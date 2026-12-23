import { config } from '../../config';
import type { UseOpenFieldsResult } from '../../hooks/useOpenFields';
import { language, t } from '../../i18n';
import { labelClass } from '../../styles/fieldClasses';

interface ReCaptchaFrameProps {
  openFields: UseOpenFieldsResult;
}

// Google's reCAPTCHA v2 checkbox has a fixed size.
const WIDGET_WIDTH = 304;
const WIDGET_HEIGHT = 78;

/**
 * CardCom's reCAPTCHA iframe (OpenFieldsController.ReCaptcha). The captcha sends its token to the
 * master frame, which adds it to the charge and reports `handleValidations` / `reCaptcha` to us.
 * Render it together with the master frame: the master frame finds it by the exact name
 * `CardComCaptchaIframe`. Its `reCaptchaFieldCSS` usually arrives before the captcha page listens,
 * so we also send the CSS ourselves on load.
 */
export function ReCaptchaFrame({ openFields }: ReCaptchaFrameProps) {
  const { captchaFrameRef, captchaValid, styleCaptchaFrame } = openFields;

  return (
    <div className="mt-4">
      <span className={labelClass}>{t('captcha')}</span>
      {/* Google's widget can't shrink - on very narrow screens scale the iframe down instead of clipping it. */}
      <div className="max-w-full overflow-hidden" style={{ width: WIDGET_WIDTH, height: WIDGET_HEIGHT }}>
        <iframe
          ref={captchaFrameRef}
          name="CardComCaptchaIframe"
          src={`${config.openFieldsBaseUrl}/ReCaptcha?language=${language.code}`}
          allow="payment"
          onLoad={styleCaptchaFrame}
          title={t('captcha')}
          scrolling="no"
          width={WIDGET_WIDTH}
          height={WIDGET_HEIGHT}
          className="block origin-top-left border-0 max-[340px]:scale-90 rtl:origin-top-right"
        />
      </div>
      {captchaValid === false && <p className="mt-1 text-xs text-rose-600">{t('captchaRequired')}</p>}
    </div>
  );
}
