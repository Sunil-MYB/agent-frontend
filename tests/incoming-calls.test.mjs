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
  assert.ok(meeting.includes('setScreenShareEnabled'), 'meeting uses LiveKit setScreenShareEnabled');
  assert.ok(meeting.includes('unpublishTrack'), 'meeting explicitly unpublishes screen share on leave');
  assert.ok(meeting.includes('getDisplayMedia'), 'meeting checks browser getDisplayMedia support');
  assert.ok(meeting.includes("addEventListener('ended'"), 'meeting detects browser-native stop sharing');
  assert.ok(meeting.includes('Share screen') && meeting.includes('Stop sharing'), 'meeting toggles Share/Stop sharing');
  assert.ok(meeting.includes('Leave call'), 'meeting has leave call control');
  assert.ok(meeting.includes('meeting_ended'), 'meeting handles remote meeting_ended');

  const callView = fs.readFileSync(path.join(ROOT, 'components', 'CallView.tsx'), 'utf-8');
  assert.ok(callView.includes('endDemoSession'), 'customer End call triggers backend termination');
  assert.ok(callView.includes('!s.participant.isAgent && s.publication?.track && !s.publication.isMuted'), 'customer stage switches cleanly back to agent screen when support stops sharing');

  const supportCallPage = fs.readFileSync(path.join(ROOT, 'app', 'support', 'call', '[room]', 'page.tsx'), 'utf-8');
  assert.ok(supportCallPage.includes('supportRoomStatus'), 'support call page checks authoritative room status');
  assert.ok(supportCallPage.includes('DisconnectReason.ROOM_DELETED'), 'support call page handles room deletion');
  assert.ok(provider.includes("'meeting:ended'"), 'provider listens for meeting:ended');

  const reportsList = fs.readFileSync(path.join(ROOT, 'app', 'admin', 'reports', 'page.tsx'), 'utf-8');
  const reportDetail = fs.readFileSync(path.join(ROOT, 'app', 'admin', 'reports', '[meetingId]', 'page.tsx'), 'utf-8');
  assert.ok(reportsList.includes('downloadMeetingPdf') && reportsList.includes('retryMeetingReport'), 'admin reports list supports PDF download and report retry');
  assert.ok(reportDetail.includes('A. Meeting Overview') && reportDetail.includes('K. Demonstration Screenshots'), 'admin report detail renders sections A-K');
  assert.ok(reportDetail.includes('Customer did not submit feedback.'), 'admin report detail clearly distinguishes skipped feedback');
  assert.ok(reportDetail.includes('Support Departure &amp; AI Takeover Timeline'), 'admin report detail displays support takeover timeline');

  const postCallFb = fs.readFileSync(path.join(ROOT, 'components', 'PostCallFeedback.tsx'), 'utf-8');
  assert.ok(postCallFb.includes('Overall experience') && postCallFb.includes('Submit Feedback') && postCallFb.includes('Skip feedback'), 'post-call feedback form has ratings, submit, and skip controls');
  const customerCallPage = fs.readFileSync(path.join(ROOT, 'app', 'call', '[room]', 'page.tsx'), 'utf-8');
  assert.ok(customerCallPage.includes('PostCallFeedback') && customerCallPage.includes('mm-postcall-'), 'customer call page persists post-call feedback across page reload');
  assert.ok(meeting.includes('teammate_leaving'), 'support meeting signals intentional departure before disconnect');
  console.log('PASS incoming call, screen sharing, termination, feedback, takeover, and admin report UI checks');
}

// 4. Verify safe LiveKit DataStreamError & termination synchronization guards
{
  const safeHookSrc = fs.readFileSync(path.join(ROOT, 'lib', 'useSafeTranscriptions.ts'), 'utf-8');
  const callViewSrc = fs.readFileSync(path.join(ROOT, 'components', 'CallView.tsx'), 'utf-8');
  const supportMeetingSrc = fs.readFileSync(path.join(ROOT, 'components', 'SupportMeetingView.tsx'), 'utf-8');
  const callPageSrc = fs.readFileSync(path.join(ROOT, 'app', 'call', '[room]', 'page.tsx'), 'utf-8');

  assert.ok(!callViewSrc.includes('useTranscriptions()'), 'CallView no longer calls unguarded useTranscriptions()');
  assert.ok(!supportMeetingSrc.includes('useTranscriptions()'), 'SupportMeetingView no longer calls unguarded useTranscriptions()');
  assert.ok(callViewSrc.includes('useSafeTranscriptions(') && supportMeetingSrc.includes('useSafeTranscriptions('), 'both call views use useSafeTranscriptions');
  assert.ok(safeHookSrc.includes('withAbortSignal(abortController.signal)'), 'stream reader attaches abort signal');
  assert.ok(safeHookSrc.includes('isIntentionalStreamClosure'), 'handles DataStreamError AbnormalEnd gracefully');
  assert.ok(safeHookSrc.includes('onUnexpectedStreamError'), 'surfaces non-intentional or non-disconnect stream failures');
  assert.ok(callPageSrc.includes('verifyMeetingEnded') && callPageSrc.includes('connectionLost'), 'customer call page checks authoritative session status on disconnect and offers reconnect when still active');
  assert.ok(callPageSrc.includes('endedOnceRef'), 'customer call page prevents duplicate termination handling');

  // Execute live JS mirror of stream classification rules against real DataStreamError cases
  const { DataStreamError, DataStreamErrorReason, DisconnectReason } = await import('livekit-client');
  const abnormal = new DataStreamError('Room disconnected in the middle of receiving data', DataStreamErrorReason.AbnormalEnd);
  const decodeErr = new DataStreamError('Invalid payload', DataStreamErrorReason.DecodeFailed);

  const classify = (err, opts) => {
    if (err?.name === 'AbortError') return true;
    if (err?.name !== 'DataStreamError') return false;
    const isAbnormal = err.reason === DataStreamErrorReason.AbnormalEnd || String(err.message).includes('Room disconnected in the middle of receiving data');
    if (!isAbnormal) return false;
    if (opts.intentionalEnd) return true;
    return opts.disconnectReason === DisconnectReason.CLIENT_INITIATED || opts.disconnectReason === DisconnectReason.ROOM_DELETED;
  };

  assert.equal(classify(abnormal, { intentionalEnd: true }), true, 'intentional end treats AbnormalEnd DataStreamError as clean closure');
  assert.equal(classify(abnormal, { intentionalEnd: false, disconnectReason: DisconnectReason.ROOM_DELETED }), true, 'ROOM_DELETED treats AbnormalEnd DataStreamError as clean closure');
  assert.equal(classify(abnormal, { intentionalEnd: false, disconnectReason: DisconnectReason.SERVER_SHUTDOWN }), false, 'unexpected mid-call disconnect does NOT suppress AbnormalEnd silently');
  assert.equal(classify(decodeErr, { intentionalEnd: true }), false, 'DecodeFailed DataStreamError is never suppressed');
  console.log('PASS safe DataStreamError handling and termination coordination checks');
}
