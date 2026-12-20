const DRAFT_KEY = "yaddii-post-draft";
const DB_NAME = "yaddii-post-draft";
const STORE = "photos";

export type PostDraft = {
  mainCategory: string;
  category: string;
  title: string;
  price: string;
  governorate: string;
  city: string;
  neighborhood: string;
  description: string;
  sellerPhone: string;
  listingType: "fixed" | "auction";
  bidIncrement: number;
  reservePrice: number | "";
  auctionDuration: number;
  attributes: Record<string, string>;
};

export function readPostDraft(): PostDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as PostDraft) : null;
  } catch {
    return null;
  }
}

export function writePostDraft(draft: PostDraft) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearPostDraft() {
  localStorage.removeItem(DRAFT_KEY);
  void clearDraftPhotos();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function writeDraftPhotos(files: File[]) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(
      files.map((file) => ({ name: file.name, type: file.type, blob: file })),
      "current",
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function readDraftPhotos(): Promise<File[]> {
  const db = await openDb();
  const rows = await new Promise<{ name: string; type: string; blob: Blob }[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get("current");
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return rows.map((row) => new File([row.blob], row.name, { type: row.type }));
}

async function clearDraftPhotos() {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete("current");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Draft photo cleanup is best-effort.
  }
}
