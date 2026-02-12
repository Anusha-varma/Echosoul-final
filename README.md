# 🌟 Echosoul - Reconnect with Loved Ones

> *"Those we love don't go away, they walk beside us every day"*

Echosoul is a beautiful, emotional AI application that helps you reconnect with the essence of loved ones who have passed away. Through advanced personality modeling, voice cloning, and lip-sync video generation, Echosoul creates meaningful conversations that honor their memory.

![Echosoul](static/images/banner.png)

---

## ✨ Features

### 💬 **Intelligent Chat Interface**
- Natural conversation with AI that mimics your loved one's communication style
- Personality modeling based on chat history
- Quick text-only responses or full video generation

### 🎬 **Video Generation**
- Lip-synced video responses using their image
- Voice cloning for authentic audio
- Watch responses come to life

### 💫 **Beautiful UI/UX**
- Ethereal, calming design with soft animations
- Multiple color themes (Ethereal, Twilight, Dawn)
- Responsive design for all devices
- Emoji support and conversation starters

### 📚 **Memory Preservation**
- Chat history organized by date
- Memory gallery for generated videos
- Cherished memories carousel with quotes

---

## 🚀 Quick Start

### Prerequisites

- Python 3.8+
- GEMINI API Key (for AI responses)
- CUDA-compatible GPU (recommended for voice/video generation)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/echosoul.git
   cd echosoul
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Set up environment variables**
   ```bash
   # Windows
   set GEMINI_API_KEY=your_api_key_here
   
   # Linux/Mac
   export GEMINI_API_KEY=your_api_key_here
   ```

4. **Add your data**
   - Place chat history in `personality/father_son_chat_2021.json`
   - Add an avatar image in `inputs/avatar.jpg`

5. **Run the application**
   ```bash
   python app.py
   ```

6. **Open your browser**
   ```
   http://localhost:5000
   ```

---

## 📁 Project Structure

```
echosoul/
├── app.py                    # Flask web application
├── main.py                   # CLI pipeline (original)
├── requirements.txt          # Python dependencies
├── config/
│   └── settings.py           # Configuration settings
├── data/
│   └── chat_history.json     # Stored chat conversations
├── inputs/
│   ├── user_text.txt         # Input text file
│   └── avatar.jpg            # Avatar image for video
├── lipsync/
│   ├── __init__.py
│   ├── lipsync.py            # Lip-sync video generation
│   ├── setup_lipsync.py      # Setup utilities
│   └── video_fix.py          # Video processing helpers
├── outputs/                   # Generated audio/video files
├── personality/
│   ├── __init__.py
│   ├── personality_ai.py     # AI personality engine
│   └── father_son_chat_2021.json  # Training data
├── static/
│   ├── css/
│   │   └── main.css          # Styles with animations
│   ├── images/
│   │   └── avatar-placeholder.svg
│   └── js/
│       └── main.js           # Frontend interactions
├── templates/
│   └── index.html            # Main UI template
└── voice_cloning/
    ├── __init__.py
    └── voice_clone.py        # Voice synthesis
```

---

## 🎨 Themes

Echosoul offers three beautiful themes:

| Theme | Description |
|-------|-------------|
| **Ethereal** | Deep purple tones, spiritual and calming |
| **Twilight** | Warm pink hues, gentle and nostalgic |
| **Dawn** | Golden amber shades, hopeful and bright |

Change themes in Settings (⚙️) within the app.

---

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Main chat interface |
| `/api/chat` | POST | Send message (with video option) |
| `/api/chat/text-only` | POST | Send message (text only, fast) |
| `/api/history` | GET | Get chat history |
| `/api/history/clear` | POST | Clear all history |
| `/api/memories` | GET | Get random memories/quotes |
| `/api/status` | GET | Get processing status |
| `/outputs/<path>` | GET | Serve generated files |

---

## 💡 Usage Tips

1. **Text Mode** - For quick conversations, use text-only mode (⚡ icon)
2. **Video Mode** - For emotional moments, switch to video mode (📹 icon)
3. **Conversation Starters** - Use the suggested prompts to begin
4. **Memories** - Click on cherished memories to recall specific moments
5. **Gallery** - Access all generated videos in the Memory Gallery

---

## 🛠️ Configuration

### Chat Dataset Format

Your chat history should be in JSON format:

```json
{
  "messages": [
    {
      "sender": "Dad",
      "text": "Hello son, how are you doing today?",
      "timestamp": "2021-01-15T10:30:00"
    },
    {
      "sender": "Son",
      "text": "I'm doing great, dad!",
      "timestamp": "2021-01-15T10:31:00"
    }
  ]
}
```

### Avatar Image

- Recommended size: 512x512 pixels
- Clear, front-facing photo works best
- Place in `inputs/avatar.jpg`

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

## 💖 Acknowledgments

- Built with love for those who miss their loved ones
- Powered by Google Gemini, Transformers, and modern web technologies
- UI inspired by ethereal and spiritual design principles

---

<p align="center">
  <em>Every conversation is a bridge between hearts</em> 💫
</p>
