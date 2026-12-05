import { useEffect, useState } from "react";

export function useApiData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (value) => { if (current) setData(value); },
      (failure: Error) => { if (current) setError(failure.message); },
    );
    return () => { current = false; };
  }, [load, attempt]);

  function retry() {
    setData(undefined);
    setError("");
    setAttempt((previous) => previous + 1);
  }

  return { data, error, setData, retry };
}
