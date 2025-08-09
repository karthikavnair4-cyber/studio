let alarms = [];

// Helper function to convert 24-hour time string to a Date object for today or tomorrow
function getNextAlarmTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const now = new Date();
  let alarmTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);

  if (alarmTime <= now) {
    // If the time is in the past for today, schedule it for tomorrow
    alarmTime.setDate(alarmTime.getDate() + 1);
  }
  
  return alarmTime;
}

self.addEventListener('message', (event) => {
  const { type, payload } = event.data;

  if (type === 'SET_ALARM') {
    const newAlarm = payload.alarm;
    // Remove any existing alarm with the same ID to prevent duplicates
    alarms = alarms.filter(a => a.id !== newAlarm.id);
    alarms.push(newAlarm);
    // Sort alarms to check the next one soonest
    alarms.sort((a,b) => a.time.localeCompare(b.time));
    console.log('Alarm set:', newAlarm);
  }
  
  if (type === 'REMOVE_ALARM') {
    alarms = alarms.filter(a => a.id !== payload.id);
    console.log('Alarm removed:', payload.id);
  }

  if (type === 'GET_ALARMS') {
    self.clients.matchAll().then(clients => {
      clients.forEach(client => {
        client.postMessage({ type: 'ALL_ALARMS', payload: { alarms } });
      });
    });
  }
});

function checkAlarms() {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  
  const triggeredAlarms = alarms.filter(alarm => {
    const [alarmHours, alarmMinutes] = alarm.time.split(':').map(Number);
    return alarmHours === now.getHours() && alarmMinutes === now.getMinutes();
  });

  triggeredAlarms.forEach(alarm => {
    console.log("ALARM TRIGGERED:", alarm);
    self.registration.showNotification("KARTHI'S ALARM", {
      body: `It's ${alarm.displayTime}! Time to wake up!`,
      icon: '/icon.png', // Make sure you have an icon file
      data: {
        url: alarm.url
      }
    });
    
    // Notify client pages
    self.clients.matchAll().then(clients => {
      clients.forEach(client => {
        client.postMessage({ type: 'ALARM_TRIGGERED', payload: { alarm } });
      });
    });

    // Remove the alarm after it has been triggered
    alarms = alarms.filter(a => a.id !== alarm.id);
  });
}

// Check alarms every 20 seconds
setInterval(checkAlarms, 20000);

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  
  const urlToOpen = event.notification.data.url;
  if (urlToOpen) {
    event.waitUntil(
      clients.openWindow(urlToOpen)
    );
  }
});

self.addEventListener('install', (event) => {
  console.log('Service worker installed');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('Service worker activated');
  event.waitUntil(self.clients.claim());
});