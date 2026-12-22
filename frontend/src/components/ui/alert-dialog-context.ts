import { createContext } from "svelte";

export interface AlertDialogContextValue {
  close: () => void;
}

export const [getAlertDialogContext, setAlertDialogContext] = createContext<AlertDialogContextValue>();
