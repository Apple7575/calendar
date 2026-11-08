import {holdFocusLink,takeFocusLink} from './focusLink';
import {holdScreenLink,takeScreenLink} from './screenLink';

/**
 * App.tsx가 받은 링크를 받아 두기만 한다(S2-08 집중 링크, BL-27 화면 링크).
 * 마지막에 온 링크 하나만 남긴다. 집중 링크와 화면 링크가 둘 다 열리지 않게.
 */
export function holdAppLink(url:string|null|undefined){
 if(holdFocusLink(url)){takeScreenLink();return true}
 if(holdScreenLink(url)){takeFocusLink();return true}
 return false;
}
