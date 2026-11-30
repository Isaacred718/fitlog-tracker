export type AiProvider = 'openai' | 'anthropic' | 'gemini';
export interface AiConfig { provider: AiProvider; apiKey: string; model: string }
export const AI_CONFIG_KEY = 'fitlog-ai-config-v1';
export const AI_DEFAULTS: Record<AiProvider, { model: string }> = {
  openai: { model: 'gpt-4o-mini' },
  anthropic: { model: 'claude-haiku-4-5' },
  gemini: { model: 'gemini-2.5-flash' },
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const storage = (): StorageLike => localStorage;

export function loadAiConfig(store: StorageLike = storage()): AiConfig | null {
  try {
    const parsed = JSON.parse(store.getItem(AI_CONFIG_KEY) ?? 'null') as Partial<AiConfig> | null;
    if (!parsed || !['openai', 'anthropic', 'gemini'].includes(parsed.provider ?? '') || typeof parsed.apiKey !== 'string') return null;
    return { provider: parsed.provider as AiProvider, apiKey: parsed.apiKey, model: typeof parsed.model === 'string' && parsed.model ? parsed.model : AI_DEFAULTS[parsed.provider as AiProvider].model };
  } catch { return null; }
}

export function saveAiConfig(config: AiConfig, store: StorageLike = storage()): AiConfig {
  const saved = { provider: config.provider, apiKey: config.apiKey, model: config.model || AI_DEFAULTS[config.provider].model };
  store.setItem(AI_CONFIG_KEY, JSON.stringify(saved));
  return saved;
}

export function clearAiConfig(store: StorageLike = storage()): void { store.removeItem(AI_CONFIG_KEY); }
