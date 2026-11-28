import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

import { AppTabKey } from '@/types/app';

interface AssistantContextValue {
  isOpen: boolean;
  activeTab: AppTabKey;
  draftPrompt: string;
  openAssistant: (initialPrompt?: string) => void;
  closeAssistant: () => void;
  setActiveTab: (tab: AppTabKey) => void;
  setDraftPrompt: (prompt: string) => void;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTabKey>('home');
  const [draftPrompt, setDraftPrompt] = useState('');

  const openAssistant = useCallback((initialPrompt?: string) => {
    if (typeof initialPrompt === 'string') {
      setDraftPrompt(initialPrompt);
    }
    setIsOpen(true);
  }, []);

  const closeAssistant = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo<AssistantContextValue>(
    () => ({
      isOpen,
      activeTab,
      draftPrompt,
      openAssistant,
      closeAssistant,
      setActiveTab,
      setDraftPrompt,
    }),
    [
      isOpen,
      activeTab,
      draftPrompt,
      openAssistant,
      closeAssistant,
    ]
  );

  return (
    <AssistantContext.Provider value={value}>
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistant(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error('useAssistant must be used inside AssistantProvider');
  }
  return ctx;
}
