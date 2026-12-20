import type {CharacterId} from '../data/monopolyData';

import nailongImg from '../assets/images/nb_char_nailong_1797746470962.jpg';
import pandaImg from '../assets/images/nb_char_panda_1797746472557.jpg';
import ggbondImg from '../assets/images/nb_char_ggbond_1797746471420.jpg';
import niulaiImg from '../assets/images/nb_char_niulai_1797746474711.jpg';
import bearsImg from '../assets/images/nb_char_bears_1797746519769.jpg';
import nezhaImg from '../assets/images/nb_char_nezha_1797746519855.jpg';
import baxianImg from '../assets/images/nb_char_baxian_1797746522567.jpg';
import bunnyImg from '../assets/images/nb_char_bunny_1797746520661.jpg';

export const CHARACTER_PORTRAIT_URLS: Record<CharacterId, string> = {
  nailong: nailongImg,
  panda: pandaImg,
  ggbond: ggbondImg,
  niulai: niulaiImg,
  bears: bearsImg,
  nezha: nezhaImg,
  baxian: baxianImg,
  bunny: bunnyImg,
};

interface CharacterAvatarProps {
  characterId: CharacterId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  locked?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CharacterAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-10 h-10',
  md: 'w-13 h-13',
  lg: 'w-18 h-18',
  xl: 'w-22 h-22',
};

const RING_CLASSES: Record<CharacterId, string> = {
  nailong: 'border-[#F4C542] bg-[#FFF7D1]',
  panda: 'border-[#7DD3B6] bg-[#ECFBF5]',
  ggbond: 'border-[#E85D75] bg-[#FFEBF0]',
  niulai: 'border-[#E89B42] bg-[#FFF3E0]',
  bears: 'border-[#C99669] bg-[#F9EFE5]',
  nezha: 'border-[#E04352] bg-[#FFECEF]',
  baxian: 'border-[#16A080] bg-[#E9FAF4]',
  bunny: 'border-[#F29CB3] bg-[#FFF0F4]',
};

/**
 * Authentic Nano Banana 3D cartoon portraits for all 8 playable characters.
 * Locally bundled inside Vite assets for 100% offline Mainland China usage.
 */
export function CharacterAvatar({
  characterId,
  size = 'md',
  locked = false,
  className = '',
}: CharacterAvatarProps) {
  const src = CHARACTER_PORTRAIT_URLS[characterId] || CHARACTER_PORTRAIT_URLS.bunny;
  return (
    <div
      className={`${SIZE_CLASSES[size]} ${RING_CLASSES[characterId]} rounded-full border-2 overflow-hidden shrink-0 shadow-xs ${
        locked ? 'grayscale opacity-75' : ''
      } ${className}`}
    >
      <img
        src={src}
        alt={characterId}
        className="w-full h-full object-cover"
        draggable={false}
      />
    </div>
  );
}
