let intervalId = null;
const DB_NAME = 'alarmDB';
const STORE_NAME = 'alarms';

const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = event => resolve(event.target.result);
    request.onerror = event => reject(event.target.error);
  });
};

const getAlarms = async () => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const setAlarm = async (alarm) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(alarm);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const removeAlarm = async (id) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};


const checkAlarms = async () => {
    const alarms = await getAlarms();
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5); // HH:MM

    for (const alarm of alarms) {
        if (alarm.time === currentTime) {
            await triggerAlarm(alarm);
            await removeAlarm(alarm.id);
        }
    }
}

const triggerAlarm = async (alarm) => {
    await self.clients.openWindow(alarm.url);
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(client => {
        client.postMessage({
            type: 'ALARM_TRIGGERED',
            payload: { alarm }
        });
    });
};

self.addEventListener('install', event => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  self.clients.claim();
  if (!intervalId) {
    intervalId = setInterval(checkAlarms, 1000);
  }
});

self.addEventListener('message', async (event) => {
  const { type, payload } = event.data;
  if (type === 'SET_ALARM') {
    await setAlarm(payload.alarm);
  } else if (type === 'REMOVE_ALARM') {
    await removeAlarm(payload.id);
  } else if (type === 'GET_ALARMS') {
    const alarms = await getAlarms();
     event.source.postMessage({ type: 'ALL_ALARMS', payload: { alarms } });
  }
});
