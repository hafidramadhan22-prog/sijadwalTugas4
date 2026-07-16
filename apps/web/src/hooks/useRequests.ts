import { useCallback, useEffect, useState } from "react";
import { schedulingService } from "../services/scheduling";
import type { SchedulingRequest } from "../types/domain";

export function useRequests() {
  const [requests, setRequests] = useState<SchedulingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRequests(await schedulingService.list());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Data belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { requests, loading, error, reload: load };
}
