"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  TitlePreviewSheet,
  type TitlePreviewTarget,
} from "@/components/title-preview-sheet";

type TitlePreviewContextValue = {
  openPreview: (target: TitlePreviewTarget) => void;
  closePreview: () => void;
};

const TitlePreviewContext = createContext<TitlePreviewContextValue | null>(
  null,
);

function subscribe() {
  return () => {};
}

/**
 * App-wide title preview sheet. Movie cards call `openPreview` instead of
 * navigating straight to the detail page (cmd/ctrl-click still opens full).
 */
export function TitlePreviewProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<TitlePreviewTarget | null>(null);
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const openPreview = useCallback((next: TitlePreviewTarget) => {
    setTarget(next);
  }, []);

  const closePreview = useCallback(() => {
    setTarget(null);
  }, []);

  const value = useMemo(
    () => ({ openPreview, closePreview }),
    [openPreview, closePreview],
  );

  return (
    <TitlePreviewContext.Provider value={value}>
      {children}
      {mounted && target ? (
        <TitlePreviewSheet
          key={`${target.mediaType}-${target.id}`}
          target={target}
          onClose={closePreview}
          onOpenRelated={openPreview}
        />
      ) : null}
    </TitlePreviewContext.Provider>
  );
}

export function useTitlePreview() {
  const ctx = useContext(TitlePreviewContext);
  if (!ctx) {
    throw new Error("useTitlePreview must be used within TitlePreviewProvider");
  }
  return ctx;
}

/** Safe for cards that may render outside the provider during tests. */
export function useTitlePreviewOptional() {
  return useContext(TitlePreviewContext);
}
