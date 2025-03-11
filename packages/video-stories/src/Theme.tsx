import { ThemeType } from './types';

export default function Theme({ storyTheme }: { storyTheme: ThemeType }) {
  return (
    <style>
      {`

         :root {
          --sl-primary-color: ${storyTheme.primaryColor};
          --sl-secondary-color: ${storyTheme.secondaryColor};
         }
        `}
    </style>
  );
}
