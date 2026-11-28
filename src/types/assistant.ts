import { AppTabKey } from '@/types/app';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini_ai' | 'local_tool_grounded';
  toolsUsed?: string[];
  suggestedTab?: AppTabKey;
  suggestedTabLabel?: string;
  createdAtIso: string;
}
