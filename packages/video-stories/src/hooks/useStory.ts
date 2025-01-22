import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { EmblaCarouselType, EmblaOptionsType } from 'embla-carousel';

type StoryParams = {
  defaultPathname: string;
  videoStories?: any;
};

export default function useStory({ defaultPathname, videoStories }: StoryParams) {
  const pathname = usePathname();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [prevBtnDisabled, setPrevBtnDisabled] = useState(true);
  const [nextBtnDisabled, setNextBtnDisabled] = useState(true);
  const [openingPathname, setOpeningPathname] = useState<string | null>(null);
  const isFullScreen = pathname.split('/').includes(defaultPathname.replace('/', ''));

  // index video stories by slug
  const getSlideIndexed = useCallback(
    (stories?: any) =>
      stories?.reduce(
        (acc: any, videoStory: any, i: any) => {
          acc[videoStory.slug as string] = i;
          return acc;
        },
        {} as Record<string, number>,
      ) || {},
    [videoStories],
  );

  const slideIndex = getSlideIndexed(videoStories);
  const emblaOptions: EmblaOptionsType = {
    loop: isFullScreen,
    dragFree: !isFullScreen,
    dragThreshold: isFullScreen ? 1 : 10,
    duration: 20,
    skipSnaps: isFullScreen,
    axis: isFullScreen ? 'y' : 'x',
    align: isFullScreen ? 'start' : 'center',
  };
  const emblaPlugins = [
    WheelGesturesPlugin({
      forceWheelAxis: isFullScreen ? 'y' : 'x',
    }),
  ];
  // embla carousel
  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions, emblaPlugins);

  const onSelect = useCallback((emblaApi: EmblaCarouselType) => {
    setPrevBtnDisabled(!emblaApi.canScrollPrev());
    setNextBtnDisabled(!emblaApi.canScrollNext());
  }, []);

  const onPrevButtonClick = useCallback(() => {
    if (!emblaApi) return;
    emblaApi.scrollPrev();
  }, [emblaApi]);

  const onNextButtonClick = useCallback(() => {
    if (!emblaApi) return;
    emblaApi.scrollNext();
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect(emblaApi);
    emblaApi.on('reInit', onSelect).on('select', onSelect);
  }, [emblaApi, onSelect]);

  const onCloseFullScreen = useCallback(() => {
    if (openingPathname) {
      // close lightbox
      window.history.pushState({}, '', openingPathname);
    } else {
      // return to home
      router.push('/');
    }
  }, [openingPathname]);

  const onEscKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCloseFullScreen();
    }
  };

  const scrollToSlug = useCallback(
    (slug: string) => {
      if (!emblaApi) return;
      if (slideIndex[slug]) emblaApi?.scrollTo(slideIndex[slug], true);
    },
    [slideIndex, emblaApi],
  );

  useEffect(() => {
    // scroll to slide on pathname change
    if (!emblaApi) return;
    const actual = pathname?.replace(`${defaultPathname}/`, '');
    const index = slideIndex[actual as string];
    if (index) {
      emblaApi?.scrollTo(index, true);
    }
  }, [emblaApi]);

  useEffect(() => {
    if (isFullScreen) {
      // disable scroll on body
      document.body.style.overflow = 'hidden';
      // add event listener
      document.addEventListener('keydown', onEscKeyDown);

      return () => {
        // restore scroll on body
        document.body.style.overflow = 'unset';
        // remove event listener
        document.removeEventListener('keydown', onEscKeyDown);
      };
    } else {
      document.body.style.overflow = 'unset';
    }
  }, [isFullScreen]);

  useEffect(() => {
    setIsClient(true);
  }, []);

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
  };
}
