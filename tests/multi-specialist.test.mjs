import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

// 1. Verify SupportMeetingView integrates Invite Another Specialist + multi-participant tiles & statuses
{
  const meeting = fs.readFileSync(path.join(ROOT, 'components', 'SupportMeetingView.tsx'), 'utf-8');
  assert.ok(meeting.includes('Invite Another Specialist'), 'has Invite Another Specialist button');
  assert.ok(meeting.includes('InviteSpecialistModal'), 'renders InviteSpecialistModal');
  assert.ok(meeting.includes('otherSupportParticipants'), 'renders tiles for additional joined specialists');
  assert.ok(meeting.includes('leaveSupportMeetingByRoom'), 'explicitly releases only local specialist on leave');
  assert.ok(meeting.includes('mm-specialist-event'), 'listens for real-time specialist invite events');
  assert.ok(meeting.includes('isMicrophoneEnabled') && meeting.includes('isCameraEnabled'), 'displays participant mic and camera statuses');
  console.log('PASS SupportMeetingView multi-specialist controls and participant list checks');
}

// 2. Verify InviteSpecialistModal filters, states, and availability guards
{
  const modal = fs.readFileSync(path.join(ROOT, 'components', 'InviteSpecialistModal.tsx'), 'utf-8');
  assert.ok(modal.includes('eligibleSpecialists'), 'fetches eligible specialists from backend');
  assert.ok(modal.includes('inviteSpecialist'), 'triggers backend invite API');
  assert.ok(modal.includes('cancelSpecialistInvitation'), 'supports cancelling pending invites');
  assert.ok(modal.includes('AVAILABLE') && modal.includes('BUSY') && modal.includes('AWAY') && modal.includes('OFFLINE'), 'handles all 4 availability statuses');
  assert.ok(modal.includes('sp.can_invite && sp.effective_availability'), 'disables Invite unless eligible & AVAILABLE');
  assert.ok(modal.includes('Search by name'), 'supports search by name');
  assert.ok(modal.includes('All departments'), 'supports filtering by department');
  console.log('PASS InviteSpecialistModal UI & availability checks');
}

// 3. Verify IncomingCallScreen & SupportCallProvider specialist-invite support
{
  const inc = fs.readFileSync(path.join(ROOT, 'components', 'IncomingCallScreen.tsx'), 'utf-8');
  assert.ok(inc.includes('SPECIALIST_INVITE') && inc.includes('invited_by_name'), 'displays inviting support person name');

  const provider = fs.readFileSync(path.join(ROOT, 'components', 'SupportCallProvider.tsx'), 'utf-8');
  for (const ev of ['specialist:invited', 'specialist:invite_updated', 'specialist:left']) {
    assert.ok(provider.includes(`'${ev}'`), `provider handles ${ev}`);
  }
  console.log('PASS IncomingCallScreen & SupportCallProvider specialist invite checks');
}

// 4. Verify CallView & Admin Report multi-specialist rendering
{
  const callView = fs.readFileSync(path.join(ROOT, 'components', 'CallView.tsx'), 'utf-8');
  assert.ok(callView.includes('isMicrophoneEnabled') && callView.includes('isCameraEnabled'), 'customer CallView shows participant mic/camera statuses');

  const adminReport = fs.readFileSync(path.join(ROOT, 'app', 'admin', 'reports', '[meetingId]', 'page.tsx'), 'utf-8');
  assert.ok(adminReport.includes('Participating Support Specialists'), 'admin report renders all participating specialists');
  console.log('PASS CallView & Admin Report multi-specialist UI checks');
}
