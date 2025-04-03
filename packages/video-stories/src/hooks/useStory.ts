'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { EmblaCarouselType, EmblaOptionsType, EngineType } from 'embla-carousel';
import { StoryProps, ThemeType } from '../types';

export default function useStory({
  defaultPathname = '/stories',
  theme,
  initialStories,
  getStories,
  sliceLimit = 10,
  mode,
}: StoryProps) {
  // --- Router & Pathname ---
  const pathname = usePathname();
  const router = useRouter();

  // --- State ---
  const [isClient, setIsClient] = useState(false);
  const [prevBtnDisabled, setPrevBtnDisabled] = useState(true);
  const [nextBtnDisabled, setNextBtnDisabled] = useState(true);
  const [openingPathname, setOpeningPathname] = useState<string | null>(null);
  const [hasMoreToLoad, setHasMoreToLoad] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentStories, setStories] = useState(initialStories);

  if (sliceLimit < 4) {
    console.error('sliceLimit must be at least 4');
  }
  // --- Derived Values ---
  const isFullScreen = pathname.split('/').includes(defaultPathname.replace('/', ''));
  const storyTheme: ThemeType = {
    primaryColor: '#44816f',
    secondaryColor: '#ffffff',
    storyMaxWidth: '14rem',
    storyMinWidth: '13rem',
    ...theme,
  };

  // Build a mapping from slug to slide index
  const slideIndex = useMemo(() => {
    return currentStories.reduce<Record<string, number>>((acc, story, i) => {
      acc[story.slug as string] = i;
      return acc;
    }, {});
  }, [currentStories]);

  // --- Refs ---
  const listenForScrollRef = useRef(true);
  const hasMoreToLoadRef = useRef(true);
  const scrollListenerRef = useRef<() => void>(() => undefined);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Always track the latest stories length for async calls
  const currentStoriesRef = useRef(currentStories.length);
  useEffect(() => {
    currentStoriesRef.current = currentStories.length;
  }, [currentStories]);

  // --- Embla Options & Plugins ---
  const emblaOptions: EmblaOptionsType = {
    loop: isFullScreen,
    dragFree: !isFullScreen,
    dragThreshold: isFullScreen ? 1 : 10,
    duration: 20,
    skipSnaps: true,
    inViewThreshold: 0.2,
    axis: isFullScreen ? 'y' : 'x',
    align: isFullScreen ? 'start' : 'center',
    watchSlides: (emblaApi) => {
      const reloadEmbla = (): void => {
        const oldEngine = emblaApi.internalEngine();
        emblaApi.reInit();
        const newEngine = emblaApi.internalEngine();

        const engineModules: (keyof EngineType)[] = [
          'scrollBody',
          'location',
          'offsetLocation',
          'previousLocation',
          'target',
        ];
        engineModules.forEach((module) => {
          Object.assign(newEngine[module], oldEngine[module]);
        });

        newEngine.translate.to(oldEngine.location.get());
        const { index } = newEngine.scrollTarget.byDistance(0, false);
        newEngine.index.set(index);
        newEngine.animation.start();

        setLoadingMore(false);
        listenForScrollRef.current = true;
      };

      const reloadAfterPointerUp = (): void => {
        emblaApi.off('pointerUp', reloadAfterPointerUp);
        reloadEmbla();
      };

      const engine = emblaApi.internalEngine();
      if (hasMoreToLoadRef.current && engine.dragHandler.pointerDown()) {
        const boundsActive = engine.limit.reachedMax(engine.target.get());
        engine.scrollBounds.toggleActive(boundsActive);
        emblaApi.on('pointerUp', reloadAfterPointerUp);
      } else {
        reloadEmbla();
      }
    },
  };

  const emblaPlugins = [WheelGesturesPlugin({ forceWheelAxis: isFullScreen ? 'y' : 'x' })];

  // --- Initialize Embla Carousel ---
  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions, emblaPlugins);

  // --- Callbacks ---

  // Update button states based on embla's selection
  const onSelect = useCallback((emblaApi: EmblaCarouselType) => {
    setPrevBtnDisabled(!emblaApi.canScrollPrev());
    setNextBtnDisabled(!emblaApi.canScrollNext());
  }, []);

  // Handle scroll events for lazy loading more stories
  const onScroll = useCallback(
    (emblaApi: EmblaCarouselType) => {
      if (!listenForScrollRef.current) return;

      setLoadingMore((loadingMore) => {
        // for extra time we use lastSlide - 3
        let lastSlide = emblaApi.slideNodes().length - 3;
        lastSlide = lastSlide < 0 ? 0 : lastSlide;
        const lastSlideInView = emblaApi.slidesInView().includes(lastSlide);
        const shouldLoadMore = !loadingMore && lastSlideInView && mode === 'auto';

        if (shouldLoadMore) {
          listenForScrollRef.current = false;
          if (timeoutRef.current) clearTimeout(timeoutRef.current);
          timeoutRef.current = setTimeout(() => {
            if (!getStories) return;

            getStories({
              from: currentStoriesRef.current,
              to: currentStoriesRef.current + sliceLimit,
            }).then((stories) => {
              setStories((prevStories) => {
                if (stories.length === 0) {
                  console.warn('Max stories reached');
                  setHasMoreToLoad(false);
                  emblaApi.off('scroll', scrollListenerRef.current);
                  return prevStories;
                }

                const newStories = [...prevStories, ...stories];
                if (newStories.length > 300) {
                  console.warn('Max stories reached');
                  setHasMoreToLoad(false);
                  emblaApi.off('scroll', scrollListenerRef.current);
                }
                return newStories;
              });
            });
          }, 300);
        }
        return lastSlideInView || loadingMore;
      });
    },
    [listenForScrollRef, sliceLimit, getStories, mode],
  );

  // Attach the scroll listener to embla
  const addScrollListener = useCallback(
    (emblaApi: EmblaCarouselType) => {
      scrollListenerRef.current = () => onScroll(emblaApi);
      emblaApi.on('scroll', scrollListenerRef.current);
    },
    [onScroll],
  );

  // Prev/Next button click handlers
  const onPrevButtonClick = useCallback(() => {
    emblaApi?.scrollPrev();
  }, [emblaApi]);

  const onNextButtonClick = useCallback(() => {
    emblaApi?.scrollNext();
  }, [emblaApi]);

  // Close full screen and navigate back
  const onCloseFullScreen = useCallback(() => {
    if (openingPathname) {
      window.history.pushState({}, '', openingPathname);
    } else {
      router.push('/');
    }
  }, [openingPathname, router]);

  // Escape key closes full screen
  const onEscKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseFullScreen();
    },
    [onCloseFullScreen],
  );

  const checkHlsSupport = useCallback(() => {
    if (!isClient) return false;
    var video = document.createElement('video');
    return Boolean(
      video.canPlayType('application/vnd.apple.mpegURL') || video.canPlayType('audio/mpegurl'),
    );
  }, [isClient]);

  // Scroll to a specific story based on slug
  const scrollToSlug = useCallback(
    async (slug: string) => {
      if (!emblaApi) return;
      if (slideIndex[slug] !== undefined) {
        emblaApi.scrollTo(slideIndex[slug], true);
      }
    },
    [emblaApi, slideIndex],
  );

  // --- Effects ---

  // Setup embla events and resize listener
  useEffect(() => {
    if (!emblaApi) return;
    onSelect(emblaApi);
    emblaApi.on('reInit', onSelect).on('select', onSelect);
    addScrollListener(emblaApi);

    const onResize = () => emblaApi.reInit();
    window.addEventListener('resize', onResize);
    emblaApi.on('destroy', () => window.removeEventListener('resize', onResize));
  }, [emblaApi, onSelect, addScrollListener]);

  // Sync ref for hasMoreToLoad
  useEffect(() => {
    hasMoreToLoadRef.current = hasMoreToLoad;
  }, [hasMoreToLoad]);

  // Scroll to slide on pathname change
  useEffect(() => {
    if (!emblaApi) return;
    const actual = pathname.replace(`${defaultPathname}/`, '');
    const index = slideIndex[actual];
    if (index !== undefined) {
      emblaApi.scrollTo(index, true);
    }
  }, [emblaApi]);

  // Manage full screen body overflow and Escape key event
  useEffect(() => {
    if (!isClient) return;
    if (isFullScreen) {
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', onEscKeyDown);
      return () => {
        document.body.style.overflow = 'unset';
        document.removeEventListener('keydown', onEscKeyDown);
      };
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isFullScreen, onEscKeyDown, isClient]);

  // On hls supported plat form use native video player (iOS/Mac Safari)
  const isHlsSupported = checkHlsSupport();

  // Mark as client-side rendered
  useEffect(() => {
    setIsClient(true);
  }, []);

  // --- Return values ---
  return {
    isFullScreen,
    currentSlug: pathname,
    openingPathname,
    setOpeningPathname,
    emblaRef,
    emblaApi,
    scrollToSlug,
    onCloseFullScreen,
    prevBtnDisabled,
    nextBtnDisabled,
    onPrevButtonClick,
    onNextButtonClick,
    isClient,
    hasMoreToLoad,
    loadingMore,
    currentStories,
    storyTheme,
    defaultPathname,
    isHlsSupported,
  };
}
