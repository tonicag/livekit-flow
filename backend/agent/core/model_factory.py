"""Creates STT/LLM/TTS instances from config dicts.

Uses LiveKit inference gateway strings when possible, falling back to
plugin constructors for provider-specific options.
"""

from __future__ import annotations

from .graph import STTConfig, LLMConfig, TTSConfig


class ModelFactory:
    """Factory for creating STT/LLM/TTS model instances from config."""

    @staticmethod
    def create_stt(config: STTConfig) -> str:
        """Create an STT inference string.

        LiveKit inference gateway format: "provider/model:language"
        e.g. "deepgram/nova-3:en"
        """
        base = f"{config.provider}/{config.model}"
        if config.language:
            base += f":{config.language}"
        return base

    @staticmethod
    def create_llm(config: LLMConfig) -> str:
        """Create an LLM inference string.

        LiveKit inference gateway format: "provider/model"
        e.g. "openai/gpt-4.1-mini"
        """
        return f"{config.provider}/{config.model}"

    @staticmethod
    def create_tts(config: TTSConfig) -> str:
        """Create a TTS inference string.

        LiveKit inference gateway format: "provider/model:voice_id"
        e.g. "cartesia/sonic-3:voice_id_here"
        """
        base = f"{config.provider}/{config.model}"
        if config.voice_id:
            base += f":{config.voice_id}"
        return base

    @staticmethod
    def create_stt_override(overrides: dict) -> str | None:
        """Create an STT string from node override dict, or None if no override."""
        stt_override = overrides.get("stt")
        if not stt_override:
            return None
        config = STTConfig(**stt_override)
        return ModelFactory.create_stt(config)

    @staticmethod
    def create_llm_override(overrides: dict) -> str | None:
        llm_override = overrides.get("llm")
        if not llm_override:
            return None
        config = LLMConfig(**llm_override)
        return ModelFactory.create_llm(config)

    @staticmethod
    def create_tts_override(overrides: dict) -> str | None:
        tts_override = overrides.get("tts")
        if not tts_override:
            return None
        config = TTSConfig(**tts_override)
        return ModelFactory.create_tts(config)
