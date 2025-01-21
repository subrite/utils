'use client';
import React, { useCallback, useEffect } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { useInView } from 'react-intersection-observer';
import MuxPlayer, { MuxPlayerProps, MuxPlayerRefAttributes } from '@mux/mux-player-react';

import { useStoryPlayback } from '../hooks/useStoryPlayback';

type Props = {
  title: string | null;
  slug: string;
  defaultPathname: string;
  playbackId?: string;
  previewPlaybackId?: string;
  scrollToSlug: (slug: string) => void;
  setOpeningPathname: React.Dispatch<React.SetStateAction<string | null>>;
  currentSlug: string;
  isFullScreen: boolean;
};

export function StoryItem({
  title,
  playbackId,
  previewPlaybackId,
  slug,
  defaultPathname,
  scrollToSlug,
  setOpeningPathname,
  currentSlug,
  isFullScreen,
}: Props) {
  let timeout: NodeJS.Timeout;
  let navTimeout: NodeJS.Timeout;

  const { ref, inView } = useInView({
    threshold: 0.8,
    triggerOnce: false,
    fallbackInView: false,
  });

  const fullSlug = `${defaultPathname}/${slug}`;
  const { isPaused, playerState, updatePlayerState } = useStoryPlayback({
    slug: fullSlug,
    playBackId: playbackId,
  });
  const playerRef = React.useRef<MuxPlayerRefAttributes>(null);

  const onStoryClick = (e: React.MouseEvent) => {
    // prevent default link behavior
    e.preventDefault();

    // handle browser url/history state
    if (!isFullScreen) {
      setOpeningPathname(currentSlug);
      window.history.pushState({}, '', fullSlug);
    }
    setTimeout(() => {
      // debounce scroll to slide, timeout is needed to avoid scroll interruption
      scrollToSlug(slug);
    }, 300);
  };

  const onHover = useCallback(() => {
    // on hover during out of fullscreen, document must be loaded to avoid play event interruption
    if (!isFullScreen && document.readyState !== 'loading') {
      updatePlayerState({ slug: fullSlug, playBackId: playbackId });
    }
  }, [isFullScreen, fullSlug, playbackId, updatePlayerState]);

  useEffect(() => {
    // on view
    if (inView && isFullScreen) {
      if (currentSlug !== fullSlug) {
        // debounce push state to avoid multiple push state events during carousel scroll
        if (navTimeout) clearTimeout(navTimeout);
        navTimeout = setTimeout(() => {
          window.history.pushState({}, '', fullSlug);
        }, 100);
      }
    }
    return () => {
      if (navTimeout) clearTimeout(navTimeout);
    };
  }, [inView, fullSlug, isFullScreen]);

  useEffect(() => {
    // play the current slug video if in view and in fullscreen
    if (inView && isFullScreen) {
      updatePlayerState({ slug: fullSlug, playBackId: playbackId });
    }
  }, [currentSlug]);

  const onVolume: MuxPlayerProps['onVolumeChange'] = (e) => {
    // update playerState if player volume is changed by user
    if (playerRef.current?.muted !== playerState.isMuted) {
      updatePlayerState({ isMuted: playerRef.current?.muted });
    }
  };

  useEffect(() => {
    // mute player if playerState is muted
    if (playerRef?.current) {
      if (playerState?.isMuted !== playerRef.current?.muted) {
        playerRef?.current?.setAttribute('muted', 'true');
      }
    }
  }, [playerState]);

  useEffect(() => {
    // mute player if playerState is not muted but user goes out of fullscreen
    if (!isFullScreen && playerState?.isMuted !== true) {
      updatePlayerState({
        isMuted: true,
      });
    }
  }, [isFullScreen]);

  useEffect(() => {
    // handle play/pause
    async function playPause() {
      if (document?.readyState !== 'loading' && playerRef.current) {
        try {
          if (isPaused && !playerRef.current.paused) {
            // synch
            playerRef.current.pause();
          } else if (!isPaused && playerRef.current.paused) {
            try {
              await playerRef.current.play();
            } catch (e) {
              console.error(e);
            }
          }
        } catch (e) {
          console.error(e);
        }
      }
    }

    // debounce play/pause to avoid multiple play/pause events and abort error
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      playPause();
    }, 500);
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isPaused]);

  return (
    <Link
      ref={ref}
      href={{
        pathname: `${defaultPathname}/${slug}`,
      }}
      onClick={onStoryClick}
      onMouseEnter={onHover}
      className={clsx('group flex w-full flex-col gap-4 rounded-2xl', {
        'min-w-64 max-w-72 p-3': !isFullScreen,
        'h-full min-h-[100vh] items-center justify-center md:max-w-sm lg:max-w-md': isFullScreen,
      })}
    >
      <div
        className={clsx(
          'relative aspect-[9/16] md:w-full max-md:w-[80%] xs:w-[70%] overflow-hidden rounded-xl',
          {},
        )}
      >
        <div className="relative h-full w-full">
          <MuxPlayer
            ref={playerRef}
            preload="metadata"
            playbackId={isFullScreen ? playbackId : previewPlaybackId || playbackId}
            loop={true}
            autoPlay={false}
            className={clsx(
              'story-video-player-base',
              isFullScreen ? 'story-video-player-fullscreen' : 'story-video-player-preview',
            )}
            accentColor="#09542c"
            currentTime={isPaused ? 0 : undefined}
            muted={!isFullScreen ? true : (playerState?.isMuted ?? true)}
            onVolumeChange={onVolume}
            onError={(e) => console.error(e)}
            playerInitTime={0}
          />
        </div>
        {title ? (
          <h3 className="absolute bottom-8 p-4 text-lg font-bold leading-7 text-white">
            <span className="bg-primary text-balance box-decoration-clone px-2">{title}</span>
          </h3>
        ) : null}
      </div>
    </Link>
  );
}
