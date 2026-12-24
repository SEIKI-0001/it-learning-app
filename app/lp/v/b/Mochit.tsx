import Image from 'next/image';

export type Face = 'normal' | 'thinking' | 'cheering' | 'happy';

/** 吹き出しの話し手として添える絵。言葉は吹き出しにあるので、読み上げからは外す。 */
export function Mochit({ face, className, eager }: { face: Face; className?: string; eager?: boolean }) {
  return (
    <Image
      className={className}
      src={`/characters/mochit/${face}.webp`}
      width={512}
      height={512}
      alt=""
      unoptimized
      loading={eager ? 'eager' : 'lazy'}
    />
  );
}
