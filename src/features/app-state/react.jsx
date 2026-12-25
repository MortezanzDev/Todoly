import React, { createContext, useContext, useSyncExternalStore } from 'react';
const AppStoreContext = createContext(null);
export function AppStoreProvider({ store, children }) { return <AppStoreContext.Provider value={store}>{children}</AppStoreContext.Provider>; }
export function useAppStore() { const store=useContext(AppStoreContext);if(!store)throw new Error('App store provider is missing');return store; }
export function useAppState() { const store=useAppStore();return useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot); }
