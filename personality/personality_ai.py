import os, json, re
import numpy as np, pandas as pd
import faiss, emoji
from sentence_transformers import SentenceTransformer
from rank_bm25 import BM25Okapi
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

# ---------------- CONFIG ----------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "father_son_chat_2021.json")
GROQ_MODEL = "llama-3.3-70b-versatile"

# ---------------- GROQ ----------------
def init_groq():
    key = os.getenv("GROQ_API_KEY")
    if not key:
        raise EnvironmentError("Set GROQ_API_KEY")
    return Groq(api_key=key)

client = init_groq()

def groq_generate(prompt):
    res = client.chat.completions.create(
        messages=[{"role": "user", "content": prompt}],
        model=GROQ_MODEL,
        temperature=0.4,   # 🔥 reduced for stronger grounding
        max_tokens=150
    )
    return res.choices[0].message.content.strip()

# ---------------- LOAD ----------------
with open(DATASET_PATH, "r", encoding="utf-8") as f:
    data = json.load(f)

msgs = data.get("messages", data) if isinstance(data, dict) else data
df = pd.DataFrame(msgs)

dad_df = df[df["sender"].astype(str).str.lower() == "dad"].reset_index(drop=True)

# ---------------- CLEAN ----------------
def clean_text(t):
    if not isinstance(t, str):
        return ""
    t = emoji.replace_emoji(t.strip(), replace="")
    t = re.sub(r"\s+", " ", t)
    return t

text_col = next((c for c in ["text_original","text","message","content"] if c in dad_df.columns), None)
dad_df["clean"] = dad_df[text_col].apply(clean_text)
dad_msgs = dad_df["clean"].tolist()

# ---------------- EMBEDDINGS ----------------
embedder = SentenceTransformer("paraphrase-multilingual-mpnet-base-v2")

dad_emb = np.vstack([embedder.encode(t) for t in dad_msgs]).astype("float32")
faiss.normalize_L2(dad_emb)

index = faiss.IndexFlatIP(dad_emb.shape[1])
index.add(dad_emb)

persona_centroid = np.mean(dad_emb, axis=0)

# ---------------- BM25 ----------------
tokenized = [t.lower().split() for t in dad_msgs]
bm25 = BM25Okapi(tokenized)

# ---------------- STYLE ----------------
persona_avg_len = np.mean([len(t.split()) for t in dad_msgs])

# ---------------- RETRIEVAL ----------------
def retrieve_hybrid(query):
    query = f"{query}. This is a message from a son to his father."

    q_emb = embedder.encode(query).astype("float32")
    q_emb = q_emb / (np.linalg.norm(q_emb) + 1e-8)

    sem_scores, _ = index.search(np.array([q_emb]), len(dad_msgs))
    sem_scores = sem_scores[0]

    bm_scores = bm25.get_scores(query.lower().split())
    bm_scores = (bm_scores - bm_scores.min()) / (bm_scores.max() - bm_scores.min() + 1e-8)

    alpha = 0.7
    combined = alpha * sem_scores + (1 - alpha) * bm_scores

    ranked_ids = np.argsort(combined)[::-1]

    selected = []
    for i in ranked_ids:
        if combined[i] > 0.3:
            selected.append(i)
        if len(selected) >= 5:
            break

    if not selected:
        selected = ranked_ids[:3]

    return dad_df.iloc[selected]

# ---------------- PROMPT ----------------
def persona_prompt():
    return (
        f"You are a father replying based ONLY on the style of the example messages. "
        f"You MUST follow their tone, wording, and structure closely. "
        f"You speak briefly, casually, and give practical advice. "
        f"Typical response length is ~{int(persona_avg_len)} words. "
        f"Do NOT sound like a therapist or AI."
    )

def build_prompt(user_text):
    retrieved = retrieve_hybrid(user_text)

    msgs = [{"role": "system", "content": persona_prompt()}]

    # 🔥 stronger grounding (5 examples)
    for _, r in retrieved.head(5).iterrows():
        msgs.append({"role": "assistant", "content": r["clean"]})

    msgs.append({"role": "user", "content": user_text})

    return msgs, retrieved

def format_prompt(msgs):
    return "\n\n".join([f"{m['role'].upper()}: {m['content']}" for m in msgs]) + "\n\nDAD:"

# ---------------- METRICS ----------------
def cosine(a, b):
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

def persona_similarity(resp):
    return cosine(embedder.encode(resp), persona_centroid)

def novelty_score(resp, retrieved):
    def jacc(a, b):
        A, B = set(a.split()), set(b.split())
        return len(A & B) / len(A | B) if A | B else 0
    return 1 - max([jacc(resp, r) for r in retrieved]) if retrieved else 1

def retrieval_relevance(response, retrieved_df):
    r_emb = embedder.encode(response)
    sims = [cosine(r_emb, embedder.encode(t)) for t in retrieved_df["clean"]]
    return np.mean(sims) if sims else 0

# ---------------- GENERATION ----------------
def generate_best(prompt, n=3):
    candidates = [groq_generate(prompt) for _ in range(n)]
    return max(candidates, key=lambda c: 0.7*persona_similarity(c) + 0.3*len(c.split()))

# ---------------- MAIN ----------------
def generate_personality_reply(user_text):
    msgs, retrieved = build_prompt(user_text)
    prompt = format_prompt(msgs)

    response = generate_best(prompt)

    return {
        "response": response,
        "PS": persona_similarity(response),
        "NS": novelty_score(response, retrieved["clean"].tolist()),
        "RR": retrieval_relevance(response, retrieved),
        "length": len(response.split())
    }

# ---------------- EVALUATION ----------------
def run_evaluation(test_queries):
    results = []

    for q in test_queries:
        out = generate_personality_reply(q)
        results.append(out)

    PS = np.mean([r["PS"] for r in results])
    NS = np.mean([r["NS"] for r in results])
    RR = np.mean([r["RR"] for r in results])
    mu_gen = np.mean([r["length"] for r in results])
    mu_persona = persona_avg_len

    RL = 1 - abs(mu_gen - mu_persona) / mu_persona

    print("\n===== FINAL RESULTS =====")
    print("PS:", PS)
    print("NS:", NS)
    print("RR:", RR)
    print("RL:", RL)

# ---------------- TEST ----------------
if __name__ == "__main__":
    test_queries = [
        "I miss him a lot",
        "Why am I not improving",
        "What should I do now",
        "I feel very lost"
    ]

    run_evaluation(test_queries)