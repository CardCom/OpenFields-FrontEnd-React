import { useEffect, useRef, useState } from 'react';
import { OpenFieldsClient, postCaptchaFrameCss } from '../lib/openFieldsClient';
import { cardFieldCss, cvvFieldCss, reCaptchaFieldCss } from '../styles/iframeFieldCss';
import { config } from '../config';
import { language, t } from '../i18n';
import type { CardOwnerDetails, DoTransactionPayload, HandleSubmitData } from '../types/openfields';

export type OpenFieldsStatus = 'connecting' | 'ready' | 'submitting' | 'success' | 'error';

export interface SubmitError {
  message: string;
  responseCode: number;
}

/**
 * React adapter over OpenFieldsClient. Owns the six OpenFields iframe refs and
 * exposes plain state + actions — no component below this talks postMessage directly.
 */
export function useOpenFields(lowProfileCode: string | null) {
  const masterFrameRef = useRef<HTMLIFrameElement>(null);
  const cardNumberFrameRef = useRef<HTMLIFrameElement>(null);
  const cvvFrameRef = useRef<HTMLIFrameElement>(null);
  const applePayFrameRef = useRef<HTMLIFrameElement>(null);
  const googlePayFrameRef = useRef<HTMLIFrameElement>(null);
  const captchaFrameRef = useRef<HTMLIFrameElement>(null);
  const clientRef = useRef<OpenFieldsClient | null>(null);

  const [status, setStatus] = useState<OpenFieldsStatus>('connecting');
  const [walletsChecked, setWalletsChecked] = useState(false);
  const [isApplePayAvailable, setIsApplePayAvailable] = useState(false);
  const [isGooglePayAvailable, setIsGooglePayAvailable] = useState(false);
  const [cardValid, setCardValid] = useState<boolean | null>(null);
  const [cvvValid, setCvvValid] = useState<boolean | null>(null);
  /** reCAPTCHA solved (true) / expired or not solved (false); null until the master frame reports it. */
  const [captchaValid, setCaptchaValid] = useState<boolean | null>(null);
  const [result, setResult] = useState<HandleSubmitData | null>(null);
  const [error, setError] = useState<SubmitError | null>(null);
  /** An error the payer can fix and retry on the same LowProfile - shown on the form. */
  const [formError, setFormError] = useState<SubmitError | null>(null);

  useEffect(() => {
    if (!lowProfileCode) return;

    const client = new OpenFieldsClient(() => masterFrameRef.current?.contentWindow ?? null, config.cardcomOrigin);
    clientRef.current = client;

    const unsubscribers = [
      client.on('ready', () => {
        client.init({
          lowProfileCode,
          // the master frame has only Hebrew and English messages
          language: language.code === 'he' ? 'he' : 'en',
          screenWidth: String(window.screen.width),
          screenHeight: String(window.screen.height),
          screenColorDepth: String(window.screen.colorDepth),
          cardFieldCSS: cardFieldCss,
          cvvFieldCSS: cvvFieldCss,
          reCaptchaFieldCSS: reCaptchaFieldCss,
          placeholder: t('cardNumber'),
          cvvPlaceholder: t('cvv'),
          googlePayButton: {
            buttonType: 'pay',
            buttonColor: 'black',
            buttonSizeMode: 'fill',
            buttonRadius: 12,
            buttonLocale: language.googlePayLocale,
          },
          applePayButton: { type: 'pay', buttonstyle: 'black', locale: language.locale.split('-u-')[0], radius: 12 },
        });
        setStatus('ready');
      }),
      client.on('initialized', ({ isApplePayAvailable, isGooglePayAvailable }) => {
        setIsApplePayAvailable(isApplePayAvailable);
        setIsGooglePayAvailable(isGooglePayAvailable);
        setWalletsChecked(true);
      }),
      client.on('validation', ({ field, isValid }) => {
        if (field === 'cardNumber') setCardValid(isValid);
        if (field === 'cvv') setCvvValid(isValid);
        if (field === 'reCaptcha') setCaptchaValid(isValid);
      }),
      client.on('submitResult', (data) => {
        // The card flow can redirect too, not just Bit — honor it if present.
        if (data.redirectUrl) {
          window.location.assign(data.redirectUrl);
          return;
        }
        setResult(data);
        setStatus('success');
      }),
      client.on('submitError', (err) => {
        const submitError = {
          message: Array.isArray(err.message) ? err.message.join(', ') : err.message,
          responseCode: err.responseCode,
        };
        // 99999 = declined and the LowProfile is closed; a developer error is a bug in the page.
        // Everything else (a decline - ResponseCode 0 -, missing input, 3DS failure...) can be retried
        // on the same LowProfile: show the message on the form instead of leaving the checkout.
        const isClosed = err.responseCode === 99999 || err.isDeveloperError === true;
        if (!isClosed) {
          setFormError(submitError);
          setStatus('ready');
          return;
        }
        if (err.redirectUrl) {
          window.location.assign(err.redirectUrl);
          return;
        }
        setError(submitError);
        setStatus('error');
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      client.destroy();
      clientRef.current = null;
    };
  }, [lowProfileCode]);

  function submit(fields: DoTransactionPayload) {
    setFormError(null);
    setStatus('submitting');
    clientRef.current?.doTransaction(fields);
  }

  function setCardOwnerDetails(details: CardOwnerDetails) {
    clientRef.current?.setCardOwnerDetails(details);
  }

  /** onLoad of the reCAPTCHA iframe: style it ourselves - see postCaptchaFrameCss. */
  function styleCaptchaFrame() {
    postCaptchaFrameCss(captchaFrameRef.current?.contentWindow ?? null, reCaptchaFieldCss, config.cardcomOrigin);
  }

  return {
    status,
    walletsChecked,
    isApplePayAvailable,
    isGooglePayAvailable,
    cardValid,
    cvvValid,
    captchaValid,
    result,
    error,
    formError,
    masterFrameRef,
    cardNumberFrameRef,
    cvvFrameRef,
    applePayFrameRef,
    googlePayFrameRef,
    captchaFrameRef,
    submit,
    setCardOwnerDetails,
    styleCaptchaFrame,
  };
}

export type UseOpenFieldsResult = ReturnType<typeof useOpenFields>;
