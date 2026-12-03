/**
 * Tests of firestore.rules against the Firestore emulator. They run only when the emulator is
 * running (npm run test:rules); a normal `npm test` skips them.
 */
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { Timestamp, deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const suite = host ? describe : describe.skip;

suite('who may use CV Studio (server rules)', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    const [hostname, port] = host!.split(':');
    env = await initializeTestEnvironment({
      projectId: 'cv-studio-rules-test',
      firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: hostname, port: Number(port) },
    });
  });
  beforeEach(() => env.clearFirestore());
  afterAll(() => env.cleanup());

  const user = (uid: string, email: string, verified = true) =>
    env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
  const device = (name: string) => ({ name, addedAt: serverTimestamp(), lastSeen: serverTimestamp() });

  it('lets a verified @just.edu.bd user register up to two devices', async () => {
    const db = user('u1', 'rahima@just.edu.bd');
    const account = doc(db, 'accounts/u1');
    await assertSucceeds(setDoc(account, { email: 'rahima@just.edu.bd', devices: { a: device('Laptop') } }));
    await assertSucceeds(updateDoc(account, { 'devices.b': device('Phone') }));
    await assertFails(updateDoc(account, { 'devices.c': device('Lab PC') }));
    expect(Object.keys((await getDoc(account)).data()!.devices)).toHaveLength(2);
  });

  it('refuses other email domains, unverified emails and other people’s records', async () => {
    await assertFails(
      setDoc(doc(user('u2', 'someone@gmail.com'), 'accounts/u2'), {
        email: 'someone@gmail.com',
        devices: {},
      }),
    );
    await assertFails(
      setDoc(doc(user('u3', 'x@just.edu.bd.evil.com'), 'accounts/u3'), {
        email: 'x@just.edu.bd.evil.com',
        devices: {},
      }),
    );
    await assertFails(
      setDoc(doc(user('u4', 'karim@just.edu.bd', false), 'accounts/u4'), {
        email: 'karim@just.edu.bd',
        devices: {},
      }),
    );
    await assertFails(
      setDoc(doc(user('u5', 'karim@just.edu.bd'), 'accounts/someone-else'), {
        email: 'karim@just.edu.bd',
        devices: {},
      }),
    );
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'accounts/u1')));
  });

  it('allows removing a device only once every 7 days', async () => {
    const db = user('u6', 'nusrat@just.edu.bd');
    const account = doc(db, 'accounts/u6');
    await setDoc(account, {
      email: 'nusrat@just.edu.bd',
      devices: { a: device('Laptop'), b: device('Phone') },
    });
    // Removing without recording the time is refused.
    await assertFails(updateDoc(account, { 'devices.a': deleteField() }));
    await assertSucceeds(
      updateDoc(account, { 'devices.a': deleteField(), lastRemovalAt: serverTimestamp() }),
    );
    await assertSucceeds(updateDoc(account, { 'devices.c': device('New laptop') }));
    // A second removal in the same week is refused.
    await assertFails(updateDoc(account, { 'devices.b': deleteField(), lastRemovalAt: serverTimestamp() }));
    // Faking an old removal time is refused too.
    await assertFails(updateDoc(account, { lastRemovalAt: Timestamp.fromDate(new Date('2020-01-01')) }));
  });

  it('a week after the last removal, another device can be removed', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'accounts/u7'), {
        email: 'tania@just.edu.bd',
        devices: { a: { name: 'Old' }, b: { name: 'Phone' } },
        lastRemovalAt: Timestamp.fromDate(new Date(Date.now() - 8 * 24 * 3600 * 1000)),
      });
    });
    const account = doc(user('u7', 'tania@just.edu.bd'), 'accounts/u7');
    await assertSucceeds(
      updateDoc(account, { 'devices.a': deleteField(), lastRemovalAt: serverTimestamp() }),
    );
  });
});
