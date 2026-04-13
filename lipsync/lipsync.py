import os
import subprocess
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WAV2LIP_DIR = os.path.join(BASE_DIR, "Easy-Wav2Lip")

def generate_lipsync_video(image_path, audio_path, output_dir):
    """
    Generate lip-sync video locally using Easy-Wav2Lip.
    
    NOTE: For best results, use the Colab API which uses SadTalker
    with proper GPU acceleration and model weights.
    
    Local generation requires:
    - Easy-Wav2Lip installed in lipsync/Easy-Wav2Lip/
    - Wav2Lip.pth checkpoint in checkpoints folder
    - CUDA GPU for reasonable speed
    """
    os.makedirs(output_dir, exist_ok=True)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    result_dir = os.path.join(output_dir, timestamp)
    os.makedirs(result_dir, exist_ok=True)
    
    # Check if Easy-Wav2Lip exists
    inference_script = os.path.join(WAV2LIP_DIR, 'inference.py')
    if not os.path.exists(inference_script):
        raise FileNotFoundError(
            f"Easy-Wav2Lip not found at {WAV2LIP_DIR}. "
            "Please use Colab API for video generation, or set up Easy-Wav2Lip locally."
        )
    
    # Find checkpoint
    checkpoint_path = None
    checkpoints_dir = os.path.join(WAV2LIP_DIR, 'checkpoints')
    if os.path.exists(checkpoints_dir):
        for name in ['Wav2Lip_GAN.pth', 'Wav2Lip.pth', 'wav2lip.pth']:
            path = os.path.join(checkpoints_dir, name)
            if os.path.exists(path):
                checkpoint_path = path
                break
    
    if not checkpoint_path:
        raise FileNotFoundError(
            f"No Wav2Lip checkpoint found in {checkpoints_dir}. "
            "Please use Colab API or download the checkpoint."
        )
    
    output_video = os.path.join(result_dir, f"result_{timestamp}.mp4")
    
    # Easy-Wav2Lip command
    cmd = [
        "python", inference_script,
        "--checkpoint_path", checkpoint_path,
        "--face", image_path,
        "--audio", audio_path,
        "--pads", "0", "20", "0", "0",
        "--resize_factor", "2",
        "--outfile", output_video
    ]

    print(f"Running local lip-sync inference...")
    print(f"Command: {' '.join(cmd)}")
    
    try:
        result = subprocess.run(
            cmd, 
            capture_output=True, 
            text=True, 
            timeout=300,  # 5 minute timeout
            cwd=WAV2LIP_DIR
        )
        
        if result.returncode != 0:
            print(f"Lip-sync failed: {result.stderr}")
            raise RuntimeError(f"Lip-sync inference failed: {result.stderr}")
        
        if not os.path.exists(output_video):
            raise RuntimeError("Output video was not created")
            
    except subprocess.TimeoutExpired:
        raise RuntimeError("Lip-sync timed out after 5 minutes")
    except Exception as e:
        raise RuntimeError(f"Lip-sync failed: {str(e)}")

    return result_dir
