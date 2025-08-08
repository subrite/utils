import { getServerSession } from './getServerSession';
import { AuthData, transformSession } from '../util/transformSession';
import { cache } from 'react';

const uncachedGetServerAuth = async (): Promise<AuthData> => {
  // We can get the session from the server from the cookie
  const session = await getServerSession();
  return transformSession(session);
};

export const getServerAuth = cache(uncachedGetServerAuth);
