import React from 'react';
import type { SampleCase } from '../types/scam';

interface SamplePhoneRendererProps {
  sample: SampleCase;
  captureRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Renders a realistic Singapore-context phone chat screen using explicit hex/rgba
 * inline styles so html2canvas captures a crisp PNG without Tailwind v4 oklch parsing issues.
 */
export const SamplePhoneRenderer: React.FC<SamplePhoneRendererProps> = ({
  sample,
  captureRef,
}) => {
  const isTelegram = sample.platform === 'Telegram';
  const isSms = sample.platform === 'SMS';

  const screenBg = isTelegram ? '#0E1621' : isSms ? '#0F172A' : '#0B141A';
  const headerBg = isTelegram ? '#17212B' : isSms ? '#1E293B' : '#1F2C34';
  const bubbleBg = isTelegram ? '#182533' : isSms ? '#1E293B' : '#202C33';
  const bubbleBorder = isTelegram ? '#243447' : '#2A3942';

  const renderMessageContent = (
    text: string,
    highlightSpans?: Array<{ flagId: number; phrase: string }>
  ) => {
    if (!highlightSpans || highlightSpans.length === 0) {
      return text;
    }

    // Split text sequentially around each matched phrase so bounding boxes align tightly
    type Segment = { text: string; flagId?: number };
    let segments: Segment[] = [{ text }];

    for (const span of highlightSpans) {
      const next: Segment[] = [];
      for (const seg of segments) {
        if (seg.flagId !== undefined) {
          next.push(seg);
          continue;
        }
        const idx = seg.text.indexOf(span.phrase);
        if (idx === -1) {
          next.push(seg);
          continue;
        }
        if (idx > 0) {
          next.push({ text: seg.text.slice(0, idx) });
        }
        next.push({ text: span.phrase, flagId: span.flagId });
        if (idx + span.phrase.length < seg.text.length) {
          next.push({ text: seg.text.slice(idx + span.phrase.length) });
        }
      }
      segments = next;
    }

    return segments.map((seg, i) =>
      seg.flagId !== undefined ? (
        <span
          key={`${seg.flagId}-${i}`}
          data-xray-flag={seg.flagId}
        >
          {seg.text}
        </span>
      ) : (
        <React.Fragment key={i}>{seg.text}</React.Fragment>
      )
    );
  };

  return (
    <div
      data-offscreen-capture="true"
      style={{
        position: 'fixed',
        left: '-9999px',
        top: '0',
        pointerEvents: 'none',
        zIndex: -1,
      }}
      aria-hidden="true"
    >
      <div
        ref={captureRef}
        style={{
          width: '360px',
          backgroundColor: screenBg,
          color: '#F1F5F9',
          fontFamily: 'Arial, Helvetica, sans-serif',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Phone Status Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 18px 6px',
            backgroundColor: headerBg,
            fontSize: '11px',
            fontWeight: 600,
            color: '#CBD5E1',
          }}
        >
          <span>{sample.messages[0]?.time || '09:41'}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '10px', letterSpacing: '0.02em' }}>5G</span>
            <div
              style={{
                width: '18px',
                height: '9px',
                border: '1px solid #94A3B8',
                borderRadius: '2px',
                padding: '1px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  width: '12px',
                  height: '5px',
                  backgroundColor: '#E2E8F0',
                  borderRadius: '1px',
                }}
              />
            </div>
          </div>
        </div>

        {/* Chat App Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '8px 14px 12px',
            backgroundColor: headerBg,
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          }}
        >
          <span style={{ fontSize: '16px', color: '#94A3B8', lineHeight: 1 }}>
            ‹
          </span>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '9999px',
              backgroundColor: sample.avatarAccent,
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '13px',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {sample.avatarInitials}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '13px',
                lineHeight: '18px',
                fontWeight: 700,
                color: '#F8FAFC',
                paddingBottom: '1px',
                wordBreak: 'break-word',
              }}
            >
              {sample.contactName}
            </div>
            <div style={{ fontSize: '11px', lineHeight: '15px', color: '#94A3B8' }}>
              {sample.contactSubtitle}
            </div>
          </div>
          <div
            style={{
              fontSize: '10px',
              fontWeight: 600,
              color: '#94A3B8',
              padding: '3px 7px',
              borderRadius: '5px',
              backgroundColor: 'rgba(15, 23, 42, 0.5)',
            }}
          >
            {sample.platform}
          </div>
        </div>

        {/* Chat Body */}
        <div
          style={{
            padding: '14px 12px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            backgroundColor: screenBg,
            minHeight: '420px',
          }}
        >
          <div
            style={{
              alignSelf: 'center',
              fontSize: '10.5px',
              color: '#94A3B8',
              backgroundColor: 'rgba(30, 41, 59, 0.72)',
              padding: '3px 10px',
              borderRadius: '8px',
              marginBottom: '2px',
            }}
          >
            Today
          </div>

          {sample.messages.map((msg) => (
            <div
              key={msg.id}
              style={{
                alignSelf: 'flex-start',
                maxWidth: '92%',
                backgroundColor: bubbleBg,
                border: `1px solid ${bubbleBorder}`,
                borderRadius: '12px',
                borderTopLeftRadius: '4px',
                padding: '9px 11px 7px',
                color: '#E2E8F0',
                fontSize: '12.5px',
                lineHeight: '19px',
                wordBreak: 'break-word',
                whiteSpace: 'pre-line',
              }}
            >
              <div>{renderMessageContent(msg.text, msg.highlightSpans)}</div>
              <div
                style={{
                  marginTop: '4px',
                  textAlign: 'right',
                  fontSize: '10px',
                  color: '#64748B',
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                {msg.time}
              </div>
            </div>
          ))}
        </div>

        {/* Simulated Bottom Input Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 12px 12px',
            backgroundColor: headerBg,
            borderTop: '1px solid rgba(148, 163, 184, 0.12)',
          }}
        >
          <div
            style={{
              flex: 1,
              backgroundColor: screenBg,
              borderRadius: '16px',
              padding: '7px 12px',
              fontSize: '11.5px',
              color: '#64748B',
              border: '1px solid rgba(148, 163, 184, 0.14)',
            }}
          >
            Message
          </div>
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '9999px',
              backgroundColor: '#334155',
              color: '#CBD5E1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            ↑
          </div>
        </div>
      </div>
    </div>
  );
};
