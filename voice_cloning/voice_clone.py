import os
import soundfile as sf
import torch
from transformers import pipeline


class VoiceCloner:
    """
    Local voice synthesis fallback.
    
    NOTE: This uses generic TTS models (NOT actual voice cloning).
    For real voice cloning that sounds like a specific person,
    use the Colab API which uses XTTS-v2 with a reference voice.
    """
    
    def __init__(self, device=None):
        if device is None:
            self.device = 0 if torch.cuda.is_available() else -1
        else:
            self.device = device

        self.synthesizer = None
        self._load_model()

    def _load_model(self):
        try:
            print("Loading Bark TTS model (local fallback - not voice cloning)...")
            self.synthesizer = pipeline(
                "text-to-speech",
                model="suno/bark-small",
                device=self.device
            )
            print("Loaded suno/bark-small")
            print("⚠️  Note: For real voice cloning, use Colab API with XTTS-v2")
        except Exception as e:
            print(f"Failed to load Bark model: {e}")
            print("Falling back to VITS model...")
            try:
                self.synthesizer = pipeline(
                    "text-to-speech",
                    model="espnet/kan-bayashi_ljspeech_vits",
                    device=self.device
                )
                print("Loaded espnet VITS model")
            except Exception as e2:
                print(f"Failed to load VITS model: {e2}")
                # Try Microsoft SpeechT5
                try:
                    self.synthesizer = pipeline(
                        "text-to-speech",
                        model="microsoft/speecht5_tts",
                        device=self.device
                    )
                    print("Loaded microsoft/speecht5_tts")
                except Exception as e3:
                    print(f"All TTS models failed. Voice generation will not work locally.")
                    self.synthesizer = None

    def generate_audio(self, text, output_audio_path):
        if self.synthesizer is None:
            raise RuntimeError("No TTS model loaded. Please use Colab API for voice generation.")
        
        print(f"Generating speech for: {text[:50]}...")
        speech = self.synthesizer(text)

        os.makedirs(os.path.dirname(output_audio_path), exist_ok=True)

        # Handle different output formats
        audio_data = speech.get("audio", speech.get("waveform", None))
        sample_rate = speech.get("sampling_rate", speech.get("sample_rate", 22050))
        
        if audio_data is None:
            raise RuntimeError("TTS model did not return audio data")
        
        # Ensure audio is numpy array
        if hasattr(audio_data, 'numpy'):
            audio_data = audio_data.numpy()
        if hasattr(audio_data, 'squeeze'):
            audio_data = audio_data.squeeze()

        sf.write(
            output_audio_path,
            audio_data,
            samplerate=sample_rate
        )

        print(f"Audio saved to: {output_audio_path}")
        return output_audio_path


def clone_voice(text, output_audio_path):
    """
    Generate speech from text (local fallback).
    
    For actual voice cloning that sounds like a specific person,
    configure the Colab URL in settings - it uses XTTS-v2 with
    a reference voice sample.
    """
    cloner = VoiceCloner()
    return cloner.generate_audio(text, output_audio_path)


if __name__ == "__main__":
    # Standalone test
    out = clone_voice("I'm always with you", "outputs/generated_audio.wav")
    print("Generated:", out)
