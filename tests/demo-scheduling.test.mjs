import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Landing page presents Start Demo Now and Schedule a Demo options plus instant workflows', () => {
  const page = read('app/page.tsx');
  assert.match(page, /Start Demo Now/);
  assert.match(page, /Schedule a Demo/);
  assert.match(page, /href="\/schedule"/);
  assert.match(page, /schedulingServiceStatus/);
  assert.match(page, /Explore Our Products/);
  assert.match(page, /Start the Demo/);
});

test('Passwordless customer scheduling, join, reschedule, and cancel routes exist without auth gating', () => {
  const sched = read('app/schedule/page.tsx');
  assert.match(sched, /createDemoBooking/);
  assert.match(sched, /schedulingDates/);
  assert.match(sched, /schedulingSlots/);
  assert.match(sched, /availableProducts/);
  assert.match(sched, /bg-\[#07070d\]/);
  assert.match(sched, /lg:h-screen/);
  assert.doesNotMatch(sched, /requireAuth/);

  const joinPage = read('app/demo/join/[token]/page.tsx');
  assert.match(joinPage, /validateDemoAccessToken/);
  assert.match(joinPage, /activateScheduledDemo/);
  assert.match(joinPage, /TOO_EARLY/);
  assert.match(joinPage, /Back/);
  assert.match(joinPage, /router\.push\(`\/call\/\$\{joined\.room\}`\)/);
  assert.doesNotMatch(joinPage, /requireAuth/);
  assert.doesNotMatch(sched, /passwordless/i);
  assert.doesNotMatch(read('app/page.tsx'), /passwordless/i);

  const reschedPage = read('app/demo/reschedule/[token]/page.tsx');
  assert.match(reschedPage, /rescheduleDemoByToken/);

  const cancelPage = read('app/demo/cancel/[token]/page.tsx');
  assert.match(cancelPage, /cancelDemoByToken/);
});

test('Admin scheduling dashboard and navigation entry exist inside AdminFrame', () => {
  const frame = read('components/AdminFrame.tsx');
  assert.match(frame, /\/admin\/scheduling/);
  assert.match(frame, /Scheduling/);

  const adminSched = read('app/admin/scheduling/page.tsx');
  assert.match(adminSched, /AdminFrame/);
  assert.match(adminSched, /adminSchedulingBookings/);
  assert.match(adminSched, /adminRetryBookingEmail/);
  assert.match(adminSched, /updateAdminSchedulingConfig/);
  assert.match(adminSched, /createAdminSchedulingBlock/);
});
