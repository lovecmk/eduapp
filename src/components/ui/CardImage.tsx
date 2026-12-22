import React, { useState } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { renewImageToken } from '../../data/imageToken';

const BEARER = 'Bearer ';

/** source 에 실린 액세스 토큰과 주소 — 서버 사진이 아니면 null. */
function authOf(source: ImageProps['source']): { uri: string; token: string } | null {
  if (!source || typeof source !== 'object' || Array.isArray(source) || !('headers' in source)) return null;
  const header = source.headers?.Authorization;
  return source.uri && header?.startsWith(BEARER) ? { uri: source.uri, token: header.slice(BEARER.length) } : null;
}

/**
 * 카드 사진 — expo-image 와 같되, 토큰 만료로 실패하면 한 번 갱신해 다시 받는다.
 * `resolveCardImage` 결과를 그리는 자리는 전부 이것을 쓴다.
 */
export function CardImage({ source, onError, onLoadEnd, ...rest }: ImageProps) {
  const auth = authOf(source);
  // 어느 사진을 어느 새 토큰으로 다시 받는 중인가. 사진이 바뀌면 자연히 무효가 된다.
  const [retry, setRetry] = useState<{ uri: string; token: string } | null>(null);
  const token = retry && retry.uri === auth?.uri ? retry.token : auth?.token;
  const retried = !!retry && retry.uri === auth?.uri;
  // 렌더마다 새 객체를 주면 웹에서 사진을 매번 다시 받는다.
  const current = React.useMemo(
    () => (auth ? { uri: auth.uri, headers: { Authorization: BEARER + token } } : source),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auth?.uri, token, auth ? null : source],
  );

  return (
    <Image
      {...rest}
      source={current}
      onLoadEnd={onLoadEnd}
      onError={(event) => {
        if (!auth || !token || retried) { onError?.(event); return; }
        void renewImageToken(token).then((next) => {
          if (next) setRetry({ uri: auth.uri, token: next });
          else onError?.(event);
        });
      }}
    />
  );
}
