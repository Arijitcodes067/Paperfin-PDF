export async function library(action, key, value) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open("paperfin", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("results");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("results", "readwrite"),
        store = tx.objectStore("results");
      if (action === "save") store.put(value, key);
      if (action === "remove") store.delete(key);
      const keys = store.getAllKeys(),
        items = store.getAll();
      tx.oncomplete = () =>
        resolve(
          keys.result.map((id, i) => ({ id, file: items.result[i] })).reverse(),
        );
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
