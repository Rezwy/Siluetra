// Keep one chosen photo on this device during the Google redirect, never on a server.
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("siluetra-pending", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("photo");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function savePendingPhoto(file: File) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("photo", "readwrite");
      tx.objectStore("photo").put({ file, expires: Date.now() + 15 * 60_000 }, "pending");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
export async function takePendingPhoto(): Promise<File | null> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("photo", "readwrite");
      const store = tx.objectStore("photo");
      const read = store.get("pending");
      let file: File | null = null;
      read.onsuccess = () => {
        const saved = read.result;
        if (saved?.file instanceof File && saved.expires > Date.now()) file = saved.file;
        store.delete("pending");
      };
      tx.oncomplete = () => resolve(file);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
