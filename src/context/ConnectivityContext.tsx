import NetInfo from '@react-native-community/netinfo';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

interface ConnectivityContextValue {
  isOnline: boolean;
  connectionType: string | null;
  refreshConnectivity: () => Promise<void>;
}

const ConnectivityContext = createContext<ConnectivityContextValue | null>(null);

export function ConnectivityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOnline, setIsOnline] = useState(true);
  const [connectionType, setConnectionType] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected =
        state.isConnected !== false && state.isInternetReachable !== false;
      setIsOnline(connected);
      setConnectionType(state.type ?? null);
    });

    return () => unsubscribe();
  }, []);

  const refreshConnectivity = useCallback(async () => {
    const state = await NetInfo.fetch();
    const connected =
      state.isConnected !== false && state.isInternetReachable !== false;
    setIsOnline(connected);
    setConnectionType(state.type ?? null);
  }, []);

  const value = useMemo<ConnectivityContextValue>(
    () => ({
      isOnline,
      connectionType,
      refreshConnectivity,
    }),
    [isOnline, connectionType, refreshConnectivity]
  );

  return (
    <ConnectivityContext.Provider value={value}>
      {children}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity(): ConnectivityContextValue {
  const ctx = useContext(ConnectivityContext);
  if (!ctx) {
    throw new Error('useConnectivity must be used inside ConnectivityProvider');
  }
  return ctx;
}
