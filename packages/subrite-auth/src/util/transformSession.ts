import { Session } from 'next-auth';
import { SubriteUser } from '../types';

export interface AuthData {
  session: Session | null;
  isLoggedIn: boolean;
  user?: SubriteUser;
  hasAccess: boolean;
  isAdmin: boolean;
  isActiveSubscriber: boolean;
  checkPackage: (packageId: number) => boolean;
  checkProduct: (productId: number) => boolean;
  checkChannel: (contentId: number) => boolean;
  checkPodcast: (podcastId: number) => boolean;
}

export function transformSession(session: Session | null): AuthData {
  if (!session) {
    return {
      isLoggedIn: false,
      user: undefined,
      hasAccess: false,
      isAdmin: false,
      isActiveSubscriber: false,
      session: null,
      checkPackage: (_) => false,
      checkProduct: (_) => false,
      checkChannel: (_) => false,
      checkPodcast: (_) => false,
    };
  }
  if (session?.googlebot) {
    return {
      isLoggedIn: false,
      user: undefined,
      hasAccess: true,
      isAdmin: false,
      isActiveSubscriber: false,
      session: null,
      checkPackage: (_) => true,
      checkProduct: (_) => true,
      checkChannel: (_) => true,
      checkPodcast: (_) => true,
    };
  }

  if (session?.draftMode) {
    return {
      isLoggedIn: false,
      user: undefined,
      hasAccess: true,
      isAdmin: false,
      isActiveSubscriber: false,
      session: null,
      checkPackage: (_) => true,
      checkProduct: (_) => true,
      checkChannel: (_) => true,
      checkPodcast: (_) => true,
    };
  }

  const data = session;
  const isLoggedIn = !!data?.user;
  const user = data?.user;
  const isAdmin = user?.userType?.includes('admin') || false;
  const isActiveSubscriber = user?.subscriptions?.some((sub) => sub.status === 'active') || false;
  const hasAccess = Boolean(isAdmin || isActiveSubscriber);

  const checkChannel = (channelId: number) => {
    const access = user?.contentChannels?.find((channel) => {
      return channel?.id === channelId;
    });
    return Boolean(access);
  };

  const checkPodcast = (podcastId: number) => {
    const access = user?.podcasts?.find((podcast) => {
      return podcast?.id === podcastId;
    });
    return Boolean(access);
  };

  const checkPackage = (packageId: number) => {
    const subscribed = user?.subscriptions?.find((subscription) => {
      return subscription.status === 'active' && subscription.packageId === packageId;
    });
    return Boolean(subscribed);
  };

  const checkProduct = (productId: number) => {
    const productIds = user?.subscriptions
      ?.map((subscription) => subscription?.subscriptionProducts?.map((product) => product.id))
      .flat();

    return Boolean(productIds?.includes(productId));
  };

  return {
    isLoggedIn,
    user,
    session: data,
    hasAccess,
    isAdmin,
    isActiveSubscriber,
    checkPackage,
    checkProduct,
    checkChannel,
    checkPodcast,
  };
}
