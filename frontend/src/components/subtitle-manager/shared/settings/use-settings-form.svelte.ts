import { useI18n, type MessageKey } from "@/lib/i18n";
import { emitToast } from "@/lib/toast";
import type { ConnectionTestResult } from "@/lib/types";

export function useSettingsForm() {
  const i18n = useI18n();
  let loading = $state(true);
  let saving = $state(false);
  let testing = $state(false);
  let error = $state("");
  let loadGeneration = 0;

  function setError(value: string) {
    error = value;
  }

  async function load(task: () => Promise<void>, failKey: MessageKey, isCancelled?: () => boolean) {
    const generation = loadGeneration + 1;
    loadGeneration = generation;
    const stale = () => generation !== loadGeneration || Boolean(isCancelled?.());
    loading = true;
    error = "";
    try {
      await task();
    } catch (loadError) {
      if (stale()) {
        return;
      }
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t(failKey),
        detail: message
      });
    } finally {
      if (!stale()) {
        loading = false;
      }
    }
  }

  async function save(task: () => Promise<void>, failKey: MessageKey, savedKey: MessageKey) {
    saving = true;
    error = "";
    try {
      await task();
      emitToast({
        level: "success",
        message: i18n.t(savedKey)
      });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t(failKey),
        detail: message
      });
    } finally {
      saving = false;
    }
  }

  async function test(task: () => Promise<ConnectionTestResult>, failKey: MessageKey, okKey: MessageKey) {
    testing = true;
    error = "";
    try {
      const result = await task();
      if (result.ok) {
        emitToast({
          level: "success",
          message: i18n.t(okKey),
          detail: result.message && result.message !== "ok" ? result.message : undefined
        });
        return;
      }
      const detail = result.message || i18n.t(failKey);
      error = detail;
      emitToast({
        level: "error",
        message: i18n.t(failKey),
        detail
      });
    } catch (testError) {
      const message = testError instanceof Error ? testError.message : String(testError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t(failKey),
        detail: message
      });
    } finally {
      testing = false;
    }
  }

  return {
    get loading() {
      return loading;
    },
    get saving() {
      return saving;
    },
    get testing() {
      return testing;
    },
    get error() {
      return error;
    },
    setError,
    get busy() {
      return loading || saving || testing;
    },
    load,
    save,
    test
  };
}
