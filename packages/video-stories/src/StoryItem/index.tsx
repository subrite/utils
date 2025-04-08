'use client';
import { ReactEventHandler, useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import mux from 'mux-embed';
import { useInView } from 'react-intersection-observer';
import MuxPlayer, { MuxPlayerProps, MuxPlayerRefAttributes } from '@mux/mux-player-react';
import { GoMute } from '@react-icons/all-files/go/GoMute';
import { GoUnmute } from '@react-icons/all-files/go/GoUnmute';
import { HiOutlineLink } from '@react-icons/all-files/hi/HiOutlineLink';
import { useStoryPlayback } from '../hooks/useStoryPlayback';
import styles from './storyItem.module.css';
import { ThemeType, VideStory } from '../types';

type Props = {
  videoStory: VideStory;
  defaultPathname: string;
  scrollToSlug: (slug: string) => void;
  setOpeningPathname: React.Dispatch<React.SetStateAction<string | null>>;
  currentSlug: string;
  isFullScreen: boolean;
  theme: ThemeType;
  isHlsSupported: boolean;
};

export function StoryItem({
  videoStory,
  defaultPathname,
  setOpeningPathname,
  currentSlug,
  isFullScreen,
  theme,
  isHlsSupported,
}: Props) {
  const timeout = useRef<NodeJS.Timeout | null>(null);
  const navTimeout = useRef<NodeJS.Timeout | null>(null);
  const ready = useRef(false);
  const { slug, title, linkButton } = videoStory;
  const previewPlaybackId = videoStory.previewVideo?.asset?.playbackId;
  const playbackId = videoStory.video?.asset?.playbackId;
  const videoPlaybackId = isFullScreen ? playbackId : previewPlaybackId || playbackId;

  const envKey = process.env.MUX_ENV_KEY ?? process.env.NEXT_PUBLIC_MUX_ENV_KEY;
  const metaData = {
    player_name: isHlsSupported ? 'Native Video' : 'Mux', // any arbitrary string you want to use to identify this player
    player_init_time: Date.now(),
    video_id: videoPlaybackId,
    video_title: title ?? 'Unknown',
    // viewer_user_id: 'id', // TODO: support for user id
  };

  const { ref, inView } = useInView({
    threshold: 0.8,
    triggerOnce: false,
    fallbackInView: false,
  });

  const fullSlug = `${defaultPathname}/${slug}`;

  const { isPaused, playerState, updatePlayerState } = useStoryPlayback({
    slug: fullSlug,
    playBackId: videoPlaybackId,
  });

  const playerRef = useRef<MuxPlayerRefAttributes | HTMLVideoElement>(null);

  const onStoryClick = useCallback(
    (e: React.MouseEvent) => {
      // prevent default link behavior
      e.preventDefault();
      e.stopPropagation();

      // handle browser url/history state
      if (!isFullScreen) {
        setOpeningPathname(currentSlug);
        window.history.pushState({}, '', fullSlug);
      }
    },
    [isFullScreen, currentSlug, fullSlug],
  );

  const onHover = useCallback(() => {
    // on hover during out of fullscreen, document must be loaded to avoid play event interruption
    if (!isFullScreen && document.readyState !== 'loading') {
      updatePlayerState({ slug: fullSlug, playBackId: playbackId });
    }
  }, [isFullScreen, fullSlug, playbackId]);

  const onVolume: MuxPlayerProps['onVolumeChange'] | ReactEventHandler<HTMLVideoElement> =
    useCallback(() => {
      // update playerState if player volume is changed by user
      if (playerRef.current?.muted !== playerState.isMuted) {
        updatePlayerState({ isMuted: playerRef.current?.muted });
      }
    }, [playerRef, playerState]);

  const onMuteUnmute = useCallback(() => {
    // mute/unmute player
    if (playerRef.current) {
      if (playerRef.current.muted && playerState?.isMuted) {
        updatePlayerState({ isMuted: false });
      } else if (!playerRef.current.muted && !playerState?.isMuted) {
        updatePlayerState({ isMuted: true });
      }
    }
  }, [playerRef, playerState]);

  const onMetadataLoad: MuxPlayerProps['onLoadedMetadata'] | ReactEventHandler<HTMLVideoElement> =
    useCallback(() => {
      ready.current = true;
    }, []);

  useEffect(() => {
    // on view
    if (inView && isFullScreen) {
      if (currentSlug !== fullSlug) {
        // debounce push state to avoid multiple push state events during carousel scroll
        if (navTimeout?.current) clearTimeout(navTimeout.current);
        navTimeout.current = setTimeout(() => {
          window.history.pushState({}, '', fullSlug);
        }, 50);
      } else {
        updatePlayerState({ slug: fullSlug, playBackId: playbackId });
      }
    }
    return () => {
      if (navTimeout.current) clearTimeout(navTimeout.current);
    };
  }, [inView, fullSlug, isFullScreen, currentSlug]);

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
    // unmute player if playerState is muted but user goes into fullscreen
    if (isFullScreen && playerState?.isMuted !== false) {
      updatePlayerState({
        isMuted: false,
      });
    }
  }, [isFullScreen]);

  // handle play/pause
  const playPause = useCallback(async () => {
    if (document?.readyState !== 'loading' && playerRef.current) {
      try {
        if (isPaused && !playerRef.current.paused) {
          // synch
          playerRef.current.pause();
        } else if (!isPaused && playerState?.playBackId && playerRef.current.paused) {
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
  }, [playerRef, isPaused, playerState]);

  useEffect(() => {
    // debounce play/pause to avoid multiple play/pause events and abort error
    if (timeout?.current) clearTimeout(timeout?.current);
    timeout.current = setTimeout(() => {
      try {
        playPause();
      } catch (e) {
        console.warn('play/pause error', e);
      }
    }, 10);
    return () => {
      if (timeout?.current) clearTimeout(timeout.current);
    };
  }, [isPaused, playerRef]);

  const getPlaybackUrl = useCallback(() => {
    const playbackUrl = new URL(`https://stream.mux.com/${videoPlaybackId}.m3u8`);
    if (!isFullScreen) {
      playbackUrl.searchParams.set('max_resolution', '720p');
    } else {
      playbackUrl.searchParams.set('max_resolution', '1080p');
    }
    return playbackUrl.toString();
  }, [isFullScreen, videoPlaybackId]);

  const getPosterUrl = useCallback(() => {
    const posterUrl = new URL(`https://image.mux.com/${videoPlaybackId}/thumbnail.webp`);
    if (isFullScreen) {
      posterUrl.searchParams.set('width', '960');
    } else {
      posterUrl.searchParams.set('width', '480');
    }
    posterUrl.searchParams.set('time', '0');
    return posterUrl.toString();
  }, [isFullScreen, videoPlaybackId]);

  useEffect(() => {
    if (playerRef.current && isHlsSupported) {
      if (!envKey) {
        console.warn('No key found for mux monitoring');
        return;
      }
      mux.monitor(playerRef.current as HTMLMediaElement, {
        debug: false,
        data: {
          env_key: envKey,
          // Metadata fields
          ...metaData,
        },
      });
    }
  }, [playerRef, videoPlaybackId, title, isHlsSupported]);

  return (
    <Link
      ref={ref}
      href={{
        pathname: `${defaultPathname}/${slug}`,
      }}
      onClick={onStoryClick}
      onMouseEnter={onHover}
      className={clsx(styles.storyItem, {
        [styles.storyItemNs]: !isFullScreen,
        [styles.storyItemFs]: isFullScreen,
      })}
    >
      <div
        className={clsx(styles.videoPlayerWrapper, {
          [styles.videoPlayerWrapperNs]: !isFullScreen,
          [styles.videoPlayerWrapperFs]: isFullScreen,
        })}
      >
        {isHlsSupported ? (
          <video
            ref={playerRef as React.RefObject<HTMLVideoElement>}
            preload="none"
            poster={getPosterUrl()}
            src={getPlaybackUrl()}
            style={{
              backgroundImage: `url(${getPosterUrl()})`,
            }}
            controls={false}
            autoPlay={false}
            muted={!isFullScreen ? true : (playerState?.isMuted ?? true)}
            loop={true}
            playsInline
            onLoadedMetadata={onMetadataLoad as ReactEventHandler<HTMLVideoElement>}
            className={clsx(styles.videoPlayerHLSBase)}
            onVolumeChange={onVolume as ReactEventHandler<HTMLVideoElement>}
            onError={(e) => console.error(e)}
            onClick={(e) => {
              if (isFullScreen) {
                e.preventDefault();
                e.stopPropagation();
                playerRef.current?.paused ? playerRef.current?.play() : playerRef.current?.pause();
              }
            }}
          />
        ) : (
          <MuxPlayer
            ref={playerRef as React.RefObject<MuxPlayerRefAttributes>}
            preload="none"
            poster={getPosterUrl()}
            style={{
              backgroundImage: `url(${getPosterUrl()})`,
            }}
            onLoadedMetadata={onMetadataLoad as MuxPlayerProps['onLoadedMetadata']}
            playsInline={true}
            playbackId={videoPlaybackId}
            maxResolution={isFullScreen ? '1080p' : '720p'}
            loop={true}
            autoPlay={false}
            className={clsx(styles.videoPlayerBase, {
              [styles.videoPlayerPreview]: !isFullScreen,
            })}
            envKey={envKey}
            metadata={metaData}
            accentColor={theme.primaryColor}
            currentTime={isPaused ? 0 : undefined}
            muted={!isFullScreen ? true : (playerState?.isMuted ?? true)}
            onVolumeChange={onVolume as MuxPlayerProps['onVolumeChange']}
            onError={(e) => console.error(e)}
            playerInitTime={0}
          />
        )}
        {title ? (
          <h3 className={clsx(styles.title, { [styles.titleFs]: isFullScreen })}>
            <span className={styles.titleSpan}>{title}</span>
          </h3>
        ) : null}
        {linkButton ? (
          <div className={styles.linkButtonContainer}>
            <button
              onClick={(e) => {
                console.log('linkButton', linkButton);
                e.preventDefault();
                e.stopPropagation();
                if (typeof window === 'undefined' || !linkButton.url) return;
                if (linkButton.newTab) {
                  window.open(linkButton.url, '_blank');
                } else {
                  window.location.href = linkButton.url;
                }
              }}
              type="button"
              aria-label={linkButton.text}
              title={linkButton.url}
              className={clsx(styles.linkButton, {
                [styles.linkButtonPrimary]: linkButton.color === 'primary',
                [styles.linkButtonSecondary]: linkButton.color === 'secondary',
                [styles.linkButtonFs]: isFullScreen,
                [styles.linkButtonTop]: linkButton.position === 'top',
                [styles.linkButtonBottom]: linkButton.position === 'bottom',
                [styles.linkButtonCenter]: linkButton.position === 'center',
              })}
            >
              <HiOutlineLink size={isFullScreen ? 20 : 15} />
              <span>{linkButton.text}</span>
            </button>
          </div>
        ) : null}
      </div>
      <div
        className={clsx(styles.controlSection, {
          [styles.hidden]: !isFullScreen,
        })}
      >
        <button type="button" className={styles.muteButton} onClick={onMuteUnmute}>
          {!playerState?.isMuted ? <GoUnmute size={25} /> : <GoMute size={25} />}
        </button>
      </div>
    </Link>
  );
}
