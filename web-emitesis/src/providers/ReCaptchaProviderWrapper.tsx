'use client';

import React, { createContext, useContext } from 'react';
import { GoogleReCaptchaProvider, useGoogleReCaptcha } from 'react-google-recaptcha-v3';

interface SafeRecaptchaContextValue {
  executeRecaptcha?: (action?: string) => Promise<string>;
  isEnabled: boolean;
}

const SafeRecaptchaContext = createContext<SafeRecaptchaContextValue>({
  executeRecaptcha: undefined,
  isEnabled: false,
});

export function useSafeRecaptcha(): SafeRecaptchaContextValue {
  return useContext(SafeRecaptchaContext);
}

function ActiveRecaptchaBridge({ children }: { children: React.ReactNode }) {
  const { executeRecaptcha } = useGoogleReCaptcha();
  return (
    <SafeRecaptchaContext.Provider value={{ executeRecaptcha, isEnabled: true }}>
      {children}
    </SafeRecaptchaContext.Provider>
  );
}

interface ReCaptchaProviderWrapperProps {
  children: React.ReactNode;
  siteKey?: string;
}

export function ReCaptchaProviderWrapper({ children, siteKey }: ReCaptchaProviderWrapperProps) {
  if (!siteKey) {
    return (
      <SafeRecaptchaContext.Provider value={{ executeRecaptcha: undefined, isEnabled: false }}>
        {children}
      </SafeRecaptchaContext.Provider>
    );
  }

  return (
    <GoogleReCaptchaProvider
      reCaptchaKey={siteKey}
      language="es"
      scriptProps={{
        async: true,
        defer: true,
        appendTo: 'head',
        nonce: undefined,
      }}
    >
      <ActiveRecaptchaBridge>{children}</ActiveRecaptchaBridge>
    </GoogleReCaptchaProvider>
  );
}
