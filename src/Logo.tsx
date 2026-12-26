import { crown, word } from './drawings';

// The mark on the boards: a tree on its hill, with its roots in the ground.
// The small one has no word, because nobody could read it
export function Logo({ small = false, className = '' }: { small?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} fill="currentColor" aria-hidden="true">
      <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" strokeWidth={small ? 8 : 5} />
      <path d={crown} />
      <path d="M93 118c3-14 2-26-3-36l-16-14 4-4 17 11 3-15h5l2 16 18-13 4 4-18 16c-3 11-3 22 1 35z" />
      <path d="M12.500 112C40 107 68 108 92 104c5-1 10-1 15 0 30 5 58 5 80 1A88 88 0 0 1 12.500 112z" />
      <path d="M12.500 111a88 88 0 0 0 175 0z" />
      {small ? (
        <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round">
          <path d="M100 118v52M100 126c-12 12-34 10-48 20M100 126c12 12 34 10 48 20M100 142c-6 10-16 12-24 22M100 142c6 10 16 12 24 22" />
        </g>
      ) : (
        <>
          <path d={word} fill="#fff" />
          <path
            d="M62 164c14 5 24-3 38 1s24 3 38-1M76 174c10 3 16-2 24 0s14 2 24 0"
            fill="none"
            stroke="#fff"
            strokeWidth="1.600"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
