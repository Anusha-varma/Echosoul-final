"""
Echosoul - Advanced Web UI
A beautiful interface to reconnect with loved ones
"""

import os
import json
import base64
import requests
import threading
import traceback
from datetime import datetime
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables from .env file FIRST
load_dotenv()

# Lazy imports for AI modules (only load when needed)
_personality_module = None
_voice_module = None
_lipsync_module = None

def get_personality_module():
    global _personality_module
    if _personality_module is None:
        from personality.personality_ai import generate_personality_reply
        _personality_module = generate_personality_reply
    return _personality_module

def get_voice_module():
    global _voice_module
    if _voice_module is None:
        from voice_cloning.voice_clone import clone_voice
        _voice_module = clone_voice
    return _voice_module

def get_lipsync_module():
    global _lipsync_module
    if _lipsync_module is None:
        from lipsync.lipsync import generate_lipsync_video
        _lipsync_module = generate_lipsync_video
    return _lipsync_module

app = Flask(__name__, static_folder='static', template_folder='templates')
CORS(app)

# Configuration
OUTPUTS_DIR = os.path.join(os.path.dirname(__file__), 'outputs')
INPUTS_DIR = os.path.join(os.path.dirname(__file__), 'inputs')
CHAT_HISTORY_FILE = os.path.join(os.path.dirname(__file__), 'data', 'chat_history.json')
SETTINGS_FILE = os.path.join(os.path.dirname(__file__), 'data', 'settings.json')
AVATAR_IMAGE = os.path.join(os.path.dirname(__file__), 'inputs', 'Avatar_image.jpg')  # Correct avatar path

os.makedirs(OUTPUTS_DIR, exist_ok=True)
os.makedirs(os.path.dirname(CHAT_HISTORY_FILE), exist_ok=True)


def load_settings():
    """Load app settings including Colab URL"""
    if os.path.exists(SETTINGS_FILE):
        try:
            with open(SETTINGS_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            pass
    return {"colab_url": "", "use_colab": True}


def save_settings(settings):
    """Save app settings"""
    with open(SETTINGS_FILE, 'w', encoding='utf-8') as f:
        json.dump(settings, f, indent=2)


def generate_video_via_colab(image_path, audio_path):
    """Send image and audio to Colab API for video generation"""
    settings = load_settings()
    colab_url = settings.get('colab_url', '').strip()
    
    if not colab_url:
        return None, "Colab URL not configured"
    
    # Ensure URL ends properly
    if not colab_url.endswith('/'):
        colab_url += '/'
    
    try:
        # Read and encode files as base64
        with open(image_path, 'rb') as f:
            image_b64 = base64.b64encode(f.read()).decode('utf-8')
        
        with open(audio_path, 'rb') as f:
            audio_b64 = base64.b64encode(f.read()).decode('utf-8')
        
        # Call Colab API
        response = requests.post(
            f"{colab_url}generate-video",
            json={"image": image_b64, "audio": audio_b64},
            timeout=300  # 5 minute timeout for video generation
        )
        
        if response.status_code != 200:
            return None, f"Colab API error: {response.text}"
        
        data = response.json()
        
        if not data.get('success'):
            return None, data.get('error', 'Unknown error')
        
        # Decode and save video
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        video_dir = os.path.join(OUTPUTS_DIR, f"video_{timestamp}")
        os.makedirs(video_dir, exist_ok=True)
        
        video_filename = data.get('filename', 'result.mp4')
        video_path = os.path.join(video_dir, video_filename)
        
        with open(video_path, 'wb') as f:
            f.write(base64.b64decode(data['video']))
        
        video_url = f"/outputs/video_{timestamp}/{video_filename}"
        return video_url, None
        
    except requests.exceptions.Timeout:
        return None, "Colab API timeout - video generation took too long"
    except requests.exceptions.ConnectionError:
        return None, "Cannot connect to Colab - make sure the notebook is running"
    except Exception as e:
        return None, str(e)


def generate_full_via_colab(text):
    """
    Full pipeline via Colab: text -> cloned voice -> lip-sync video
    Uses the /generate-full endpoint which handles both voice cloning and video
    """
    settings = load_settings()
    colab_url = settings.get('colab_url', '').strip()
    
    if not colab_url:
        return None, None, "Colab URL not configured"
    
    if not colab_url.endswith('/'):
        colab_url += '/'
    
    try:
        print(f"Calling Colab full pipeline for: {text[:50]}...")
        
        response = requests.post(
            f"{colab_url}generate-full",
            json={"text": text},
            timeout=600  # 10 minute timeout for full pipeline
        )
        
        if response.status_code != 200:
            return None, None, f"Colab API error: {response.text}"
        
        data = response.json()
        
        if not data.get('success'):
            return None, None, data.get('error', 'Unknown error')
        
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        
        # Save audio
        audio_url = None
        if data.get('audio'):
            audio_path = os.path.join(OUTPUTS_DIR, f"audio_{timestamp}.wav")
            with open(audio_path, 'wb') as f:
                f.write(base64.b64decode(data['audio']))
            audio_url = f"/outputs/audio_{timestamp}.wav"
        
        # Save video
        video_url = None
        if data.get('video'):
            video_dir = os.path.join(OUTPUTS_DIR, f"video_{timestamp}")
            os.makedirs(video_dir, exist_ok=True)
            video_filename = data.get('filename', 'result.mp4')
            video_path = os.path.join(video_dir, video_filename)
            with open(video_path, 'wb') as f:
                f.write(base64.b64decode(data['video']))
            video_url = f"/outputs/video_{timestamp}/{video_filename}"
        
        return audio_url, video_url, None
        
    except requests.exceptions.Timeout:
        return None, None, "Colab API timeout - generation took too long"
    except requests.exceptions.ConnectionError:
        return None, None, "Cannot connect to Colab - make sure the notebook is running"
    except Exception as e:
        return None, None, str(e)


def load_chat_history():
    """Load chat history from JSON file"""
    if os.path.exists(CHAT_HISTORY_FILE):
        try:
            with open(CHAT_HISTORY_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except:
            return {"conversations": []}
    return {"conversations": []}


def save_chat_history(history):
    """Save chat history to JSON file"""
    with open(CHAT_HISTORY_FILE, 'w', encoding='utf-8') as f:
        json.dump(history, f, indent=2, ensure_ascii=False)


def add_message_to_history(user_msg, ai_reply, video_path=None, audio_path=None):
    """Add a new message exchange to history"""
    history = load_chat_history()
    
    today = datetime.now().strftime("%Y-%m-%d")
    timestamp = datetime.now().strftime("%H:%M")
    
    # Find today's conversation or create new one
    today_conv = None
    for conv in history["conversations"]:
        if conv["date"] == today:
            today_conv = conv
            break
    
    if not today_conv:
        today_conv = {
            "date": today,
            "date_display": datetime.now().strftime("%B %d, %Y"),
            "messages": []
        }
        history["conversations"].insert(0, today_conv)
    
    # Add messages
    today_conv["messages"].append({
        "type": "user",
        "content": user_msg,
        "timestamp": timestamp
    })
    
    today_conv["messages"].append({
        "type": "ai",
        "content": ai_reply,
        "timestamp": timestamp,
        "video_path": video_path,
        "audio_path": audio_path
    })
    
    save_chat_history(history)
    return history


# Global state for processing status
processing_status = {
    "is_processing": False,
    "current_step": "",
    "progress": 0
}


@app.route('/')
def index():
    """Main page"""
    return render_template('index.html')


@app.route('/api/chat', methods=['POST'])
def chat():
    """Process a chat message and generate response"""
    global processing_status
    
    data = request.json
    user_message = data.get('message', '').strip()
    generate_video = data.get('generate_video', True)
    
    if not user_message:
        return jsonify({"error": "Message is required"}), 400
    
    processing_status = {"is_processing": True, "current_step": "Generating response...", "progress": 10}
    
    try:
        # Step 1: Generate personality reply
        processing_status = {"is_processing": True, "current_step": "Channeling memories...", "progress": 20}
        generate_personality_reply = get_personality_module()
        ai_reply = generate_personality_reply(user_message)
        
        video_url = None
        audio_url = None
        
        if generate_video:
            settings = load_settings()
            
            # Use Colab full pipeline if configured (handles BOTH voice cloning AND video)
            if settings.get('use_colab') and settings.get('colab_url'):
                processing_status = {"is_processing": True, "current_step": "Recreating voice & video via Colab...", "progress": 50}
                
                audio_url, video_url, error = generate_full_via_colab(ai_reply)
                
                if error:
                    print(f"Colab full pipeline failed: {error}")
                    # Fall back to local processing
                    audio_url = None
                    video_url = None
            
            # Local fallback if Colab not configured or failed
            if not audio_url:
                # Step 2: Generate voice locally
                processing_status = {"is_processing": True, "current_step": "Recreating voice...", "progress": 50}
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                audio_path = os.path.join(OUTPUTS_DIR, f"audio_{timestamp}.wav")
                clone_voice = get_voice_module()
                clone_voice(ai_reply, audio_path)
                audio_url = f"/outputs/audio_{timestamp}.wav"
                
                # Step 3: Generate lip-sync video (if avatar exists)
                if os.path.exists(AVATAR_IMAGE) and not video_url:
                    processing_status = {"is_processing": True, "current_step": "Bringing them back...", "progress": 80}
                    
                    # Try Colab for video only
                    if settings.get('use_colab') and settings.get('colab_url'):
                        video_url, error = generate_video_via_colab(AVATAR_IMAGE, audio_path)
                        if error:
                            print(f"Colab video generation failed: {error}")
                    
                    # Fall back to local lip-sync
                    if not video_url:
                        try:
                            video_dir = os.path.join(OUTPUTS_DIR, f"video_{timestamp}")
                            generate_lipsync_video = get_lipsync_module()
                            result_dir = generate_lipsync_video(AVATAR_IMAGE, audio_path, video_dir)
                            
                            # Find the generated video file
                            for f in os.listdir(result_dir):
                                if f.endswith(('.mp4', '.avi', '.mov')):
                                    video_url = f"/outputs/video_{timestamp}/{f}"
                                    break
                        except Exception as local_error:
                            print(f"Local video generation failed: {local_error}")
        
        # Save to history
        add_message_to_history(user_message, ai_reply, video_url, audio_url)
        
        processing_status = {"is_processing": False, "current_step": "Complete", "progress": 100}
        
        return jsonify({
            "success": True,
            "reply": ai_reply,
            "video_url": video_url,
            "audio_url": audio_url,
            "timestamp": datetime.now().strftime("%H:%M")
        })
        
    except Exception as e:
        processing_status = {"is_processing": False, "current_step": "Error", "progress": 0}
        return jsonify({"error": str(e)}), 500


@app.route('/api/chat/text-only', methods=['POST'])
def chat_text_only():
    """Quick text-only response without video generation"""
    data = request.json
    user_message = data.get('message', '').strip()
    
    if not user_message:
        return jsonify({"error": "Message is required"}), 400
    
    try:
        generate_personality_reply = get_personality_module()
        ai_reply = generate_personality_reply(user_message)
        add_message_to_history(user_message, ai_reply)
        
        return jsonify({
            "success": True,
            "reply": ai_reply,
            "timestamp": datetime.now().strftime("%H:%M")
        })
    except Exception as e:
        print(f"Error in chat_text_only: {e}")
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route('/api/history')
def get_history():
    """Get chat history"""
    history = load_chat_history()
    return jsonify(history)


@app.route('/api/history/clear', methods=['POST'])
def clear_history():
    """Clear all chat history"""
    save_chat_history({"conversations": []})
    return jsonify({"success": True})


@app.route('/api/status')
def get_status():
    """Get current processing status"""
    return jsonify(processing_status)


@app.route('/outputs/<path:filename>')
def serve_output(filename):
    """Serve generated output files"""
    return send_from_directory(OUTPUTS_DIR, filename)


@app.route('/inputs/<path:filename>')
def serve_input(filename):
    """Serve input files like avatar image"""
    return send_from_directory(INPUTS_DIR, filename)


@app.route('/api/avatar')
def get_avatar():
    """Get avatar image path"""
    if os.path.exists(AVATAR_IMAGE):
        return jsonify({"avatar_url": "/inputs/Avatar_image.jpg"})
    return jsonify({"avatar_url": "/static/images/avatar-placeholder.svg"})


@app.route('/api/memories')
def get_memories():
    """Get some sample memories/quotes from the deceased (from dataset)"""
    try:
        from personality.personality_ai import dad_df
        samples = dad_df.sample(min(5, len(dad_df)))['clean'].tolist()
        return jsonify({"memories": samples})
    except:
        return jsonify({"memories": []})


@app.route('/api/settings', methods=['GET'])
def get_settings_endpoint():
    """Get app settings"""
    settings = load_settings()
    return jsonify(settings)


@app.route('/api/settings', methods=['POST'])
def save_settings_endpoint():
    """Save app settings"""
    data = request.json
    settings = load_settings()
    
    if 'colab_url' in data:
        settings['colab_url'] = data['colab_url'].strip()
    if 'use_colab' in data:
        settings['use_colab'] = data['use_colab']
    
    save_settings(settings)
    return jsonify({"success": True, "settings": settings})


@app.route('/api/colab/test', methods=['POST'])
def test_colab_connection():
    """Test connection to Colab API"""
    data = request.json
    colab_url = data.get('colab_url', '').strip()
    
    if not colab_url:
        return jsonify({"success": False, "error": "Colab URL is required"})
    
    if not colab_url.endswith('/'):
        colab_url += '/'
    
    try:
        response = requests.get(f"{colab_url}health", timeout=10)
        if response.status_code == 200:
            data = response.json()
            return jsonify({"success": True, "message": f"Connected to {data.get('service', 'Colab API')}"})
        else:
            return jsonify({"success": False, "error": f"API returned status {response.status_code}"})
    except requests.exceptions.Timeout:
        return jsonify({"success": False, "error": "Connection timeout"})
    except requests.exceptions.ConnectionError:
        return jsonify({"success": False, "error": "Cannot connect - make sure Colab notebook is running"})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)})


if __name__ == '__main__':
    print("\n" + "="*50)
    print("  * Echosoul - Reconnect with loved ones *")
    print("="*50)
    print("\n  Starting server at http://localhost:5000")
    print("  Press Ctrl+C to stop\n")
    app.run(debug=True, host='0.0.0.0', port=5000)
