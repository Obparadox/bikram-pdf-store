import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { auth } from '../../firebase';

export async function connectBookDrive() {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with the admin account first.');
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ login_hint:user.email || '', prompt:'consent' });
  const result = await reauthenticateWithPopup(user, provider);
  const accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
  if (!accessToken || result.user.uid !== user.uid) throw new Error('Reconnect with the same Google account.');
  return { token:accessToken, uid:user.uid };
}
