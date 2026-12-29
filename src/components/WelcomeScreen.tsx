import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface WelcomeScreenProps {
  onContinue: () => void;
}

const APP_ICON_URL = '/src/assets/images/future_leaders_icon_1798189832369.jpg';

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onContinue }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between bg-gradient-to-b from-[#0E56D1] via-[#0B4DBB] to-[#072E7A] text-white px-6 py-8 sm:py-10 select-none">
      {/* Top breathing spacer */}
      <div className="h-6" aria-hidden="true" />

      {/* Center Welcome Focal Point */}
      <div className="flex flex-col items-center text-center max-w-xl mx-auto animate-welcome-up">
        <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[28px] overflow-hidden shadow-2xl shadow-black/30 ring-2 ring-white/25 bg-[#0A3EA1] flex items-center justify-center">
          {!imgError ? (
            <img
              src={APP_ICON_URL}
              alt="Future Leaders CBT App Icon"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-4xl font-extrabold tracking-tight text-white">FL</span>
          )}
        </div>

        <h1 className="mt-8 text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] text-white [text-wrap:balance]">
          Future leaders
        </h1>

        <p className="mt-3 text-base sm:text-lg font-medium tracking-wide text-blue-100">
          better future
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="mt-10 inline-flex items-center justify-center gap-2.5 rounded-xl bg-white text-[#0B4DBB] px-8 py-3.5 text-sm sm:text-base font-bold hover:bg-blue-50 active:scale-[0.98] transition-all shadow-lg shadow-black/20 min-h-[48px] cursor-pointer whitespace-nowrap"
        >
          <span>Get Started</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Bottom Attribution on the same blue background */}
      <footer className="text-center pb-2">
        <p className="text-xs sm:text-sm font-medium tracking-wide text-blue-100/90">
          developed by Emmanuel tech
        </p>
      </footer>
    </div>
  );
};
