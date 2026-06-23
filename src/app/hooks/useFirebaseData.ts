import { useEffect, useState } from "react";
import { getFirestore, collection, onSnapshot } from "firebase/firestore";
import { getDatabase, ref as rtdbRef, onValue } from "firebase/database";
import { getCache, setCache } from "../utils/cacheManager";

export default function useFirebaseData(path: string, refreshTrigger = 0, source: "fs" | "rtdb" = "fs") {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let isMounted = true;

    const loadAndSubscribe = async () => {
      const cacheKey = `${source}:${path}`;
      const cachedData = await getCache(cacheKey);
      if (cachedData && isMounted) {
        setData(cachedData);
        setLoading(false);
      }

      if (source === "fs") {
        const db = getFirestore();
        unsub = onSnapshot(collection(db, path), async (snapshot) => {
          const newData: Record<string, any> = {};
          snapshot.forEach((doc) => {
            newData[doc.id] = doc.data();
          });

          await setCache(cacheKey, newData);
          if (isMounted) {
            setData(newData);
            setLoading(false);
          }
        });
      } else if (source === "rtdb") {
        const db = getDatabase();
        const ref = rtdbRef(db, path);
        onValue(ref, async (snapshot) => {
          const newData = snapshot.exists() ? snapshot.val() : null;
          await setCache(cacheKey, newData);
          if (isMounted) {
            setData(newData);
            setLoading(false);
          }
        });
      }
    };

    loadAndSubscribe();

    return () => {
      isMounted = false;
      if (unsub) unsub();
    };
  }, [path, refreshTrigger, source]);

  return { data, loading };
}