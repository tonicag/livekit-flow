# model_factory.py - STT/LLM/TTS Configuration

## What This File Does

Converts the workflow's model configuration into **inference gateway strings** that the LiveKit Agents SDK understands.

## LiveKit Inference Gateway

Instead of creating plugin instances directly (like `openai.LLM(model="gpt-4")`), LiveKit's inference gateway lets you use simple strings. The SDK automatically routes to the right provider through LiveKit Cloud.

This means you don't need separate API keys for OpenAI, Deepgram, Cartesia, etc. — LiveKit Cloud handles it.

## Model String Formats

| Type | Format | Example |
|------|--------|---------|
| STT | `"provider/model:language"` | `"deepgram/nova-3:en"` |
| LLM | `"provider/model"` | `"openai/gpt-4.1-mini"` |
| TTS | `"provider/model:voice_id"` | `"cartesia/sonic-3:abc123"` |

## The Functions

### Global Config (from workflow JSON)

```python
ModelFactory.create_stt(config.stt)   # STTConfig → "deepgram/nova-3:en"
ModelFactory.create_llm(config.llm)   # LLMConfig → "openai/gpt-4.1-mini"
ModelFactory.create_tts(config.tts)   # TTSConfig → "cartesia/sonic-3:voice_id"
```

### Node Overrides

Individual nodes can override the global model config:

```python
ModelFactory.create_stt_override(overrides_dict)  # Node-level STT override
ModelFactory.create_llm_override(overrides_dict)  # Node-level LLM override
ModelFactory.create_tts_override(overrides_dict)  # Node-level TTS override
```

These return `None` if the override doesn't specify that model type, so only non-None values get applied.

## How It's Used

### In entrypoint.py (global defaults)

```python
gc = graph.global_config
stt_str = ModelFactory.create_stt(gc.stt)   # "deepgram/nova-3:en"
llm_str = ModelFactory.create_llm(gc.llm)   # "openai/gpt-4.1-mini"
tts_str = ModelFactory.create_tts(gc.tts)   # "cartesia/sonic-3:voice_id"

session = AgentSession(stt=stt_str, llm=llm_str, tts=tts_str, ...)
```

### In agent_factory.py (node overrides)

```python
# If a conversation node has overrides like {"tts": {"voice_id": "different_voice"}}
kwargs = {}
tts_str = ModelFactory.create_tts_override(data.overrides)
if tts_str:
    kwargs["tts"] = tts_str

agent = DynamicAgent(..., **kwargs)
```

This lets individual nodes use different voices, models, or languages while the rest of the workflow uses the global defaults.

## Example Workflow Config

```json
{
  "global_config": {
    "stt": { "provider": "deepgram", "model": "nova-3", "language": "en" },
    "llm": { "provider": "openai", "model": "gpt-4.1-mini", "temperature": 0.7 },
    "tts": { "provider": "cartesia", "model": "sonic-3", "voice_id": "abc123" }
  }
}
```

Becomes:
- STT: `"deepgram/nova-3:en"`
- LLM: `"openai/gpt-4.1-mini"`
- TTS: `"cartesia/sonic-3:abc123"`

## Note on Temperature

The `temperature` field in `LLMConfig` is parsed but not included in the model string — it's a separate LLM configuration parameter. The model string format only carries provider/model information.
