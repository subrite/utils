
import { getServerSession } from './getServerSession';
import { AuthData, transformSession } from '../util/transformSession';

export async function getServerAuth(): Promise<AuthData> {
  // We can get the session from the server from the cookie
  const session = await getServerSession();
  return transformSession(session);
}

