import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

// 1. Service Worker push & notificationclick verification
{
  const listeners = {};
  const notifications = [];
  const openedWindows = [];
  const postedMessages = [];

  const swContext = {
    self: {
      addEventListener(type, fn) {
        listeners[type] = fn;
      },
      skipWaiting: async () => undefined,
      clients: {
        claim: async () => undefined,
        matchAll: async () => [
          {
            focus: async () => undefined,
            postMessage: msg => postedMessages.push(msg),
          },
        ],
        openWindow: async url => openedWindows.push(url),
      },
      registration: {
        showNotification: async (title, opts) => {
          notifications.push({ title, opts });
        },
      },
    },
  };
  swContext.self.self = swContext.self;
  const swSource = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf-8');
  vm.runInNewContext(swSource, swContext);

  assert.ok(listeners.push, 'sw.js registers push handler');
  assert.ok(listeners.notificationclick, 'sw.js registers notificationclick handler');

  let pushPromise;
  listeners.push({
    data: {
      json: () => ({
        title: 'Incoming MetaMate Call · OrangeHRM',
        body: 'Alice: Pricing question',
        invitation_id: 'inv-123',
        room_name: 'demo-abc',
        url: '/support/dashboard?incoming=inv-123',
        tag: 'metamate-call-inv-123',
      }),
    },
    waitUntil: p => {
      pushPromise = p;
    },
  });
  await pushPromise;
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].opts.data.invitation_id, 'inv-123');
  assert.equal(notifications[0].opts.actions[0].action, 'open');

  let clickPromise;
  listeners.notificationclick({
    notification: {
      data: notifications[0].opts.data,
      close: () => undefined,
    },
    waitUntil: p => {
      clickPromise = p;
    },
  });
  await clickPromise;
  assert.equal(postedMessages.length, 1);
  assert.equal(postedMessages[0].type, 'INCOMING_CALL_OPEN');
  assert.equal(postedMessages[0].invitation_id, 'inv-123');
  console.log('PASS sw.js push + notificationclick open incoming call');
}

// 2. Verify RingtoneEngine safety & duplicate-start guard in lib/ringtone.ts
{
  const src = fs.readFileSync(path.join(ROOT, 'lib', 'ringtone.ts'), 'utf-8');
  assert.ok(src.includes('if (this.playing) return;'), 'ringtone deduplicates duplicate start calls');
  assert.ok(src.includes('this.stopSound()'), 'ringtone stops oscillators immediately');
  assert.ok(!src.toLowerCase().includes('teams.mp3') && !src.toLowerCase().includes('microsoft'), 'no copyrighted Teams audio');
  console.log('PASS ringtone.ts deduplication and stop guards');
}

// 3. Verify IncomingCallScreen & SupportCallProvider required UI/events
{
  const screen = fs.readFileSync(path.join(ROOT, 'components', 'IncomingCallScreen.tsx'), 'utf-8');
  assert.ok(screen.includes('ACCEPT CALL'), 'has ACCEPT CALL control');
  assert.ok(screen.includes('DECLINE CALL'), 'has DECLINE CALL control');
  assert.ok(screen.includes('Mute ringtone') && screen.includes('Unmute ringtone'), 'has mute-ringtone control');

  const provider = fs.readFileSync(path.join(ROOT, 'components', 'SupportCallProvider.tsx'), 'utf-8');
  for (const ev of ['call:incoming', 'call:cancelled', 'call:timeout', 'call:declined', 'call:accepted', 'call:accept', 'call:decline', 'call:heartbeat']) {
    assert.ok(provider.includes(`'${ev}'`), `provider handles ${ev}`);
  }
  assert.ok(provider.includes('activeCallRef.current?.invitation_id === payload.invitation_id'), 'provider deduplicates duplicate incoming events');

  const meeting = fs.readFileSync(path.join(ROOT, 'components', 'SupportMeetingView.tsx'), 'utf-8');
  assert.ok(meeting.includes('Track.Source.Microphone'), 'meeting has mic control');
  assert.ok(meeting.includes('Track.Source.Camera'), 'meeting has camera control');
  assert.ok(meeting.includes('Track.Source.ScreenShare'), 'meeting has screen share control');
  assert.ok(meeting.includes('Leave call'), 'meeting has leave call control');
  console.log('PASS incoming call screen, provider events, and Teams meeting layout checks');
}
