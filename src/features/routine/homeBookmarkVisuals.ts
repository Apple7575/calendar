import type {Theme} from '../../theme/themes';
import type {HomeBookmarkTab} from '../../lib/homeBookmarks';

/**
 * Local home-card colours. With a tab (#WJH6G, 11/12) the card's primary role — the main button and the
 * progress ring — follows the chosen bookmark instead of the app green. Danger/success roles stay the app's own.
 */
export function homeBookmarkTheme(theme:Theme,tab?:HomeBookmarkTab):Theme{
 const base=theme.isDark?{...theme,colors:{...theme.colors,card:'#2B2F33',inputBg:'#343A40',border:'#454C52'}}:theme;
 if(!tab)return base;
 const accent=homeBookmarkAccent(tab,theme);
 return {...base,colors:{...base.colors,primary:accent.fill,primarySoft:accent.soft}};
}
const tones:Record<HomeBookmarkTab,{dark:string;light:string;darkFill:string;lightFill:string}>={
 recommend:{dark:'#C3ADF8',light:'#6C4FA2',darkFill:'#332D42',lightFill:'#EEE7F8'},
 words:{dark:'#9DCEF2',light:'#326B95',darkFill:'#263B49',lightFill:'#E3EFF8'},
 writing:{dark:'#E9A9C0',light:'#9C4A68',darkFill:'#432F3A',lightFill:'#F8E5ED'},
 radio:{dark:'#F3BC83',light:'#90571F',darkFill:'#433526',lightFill:'#F9ECD9'},
 focus:{dark:'#A9D1B5',light:'#426C4D',darkFill:'#293D34',lightFill:'#E6F1E7'},
 speaking:{dark:'#D7B1E6',light:'#864B8F',darkFill:'#402D43',lightFill:'#F1E5F5'},
 content:{dark:'#E6BC89',light:'#8C5B27',darkFill:'#433626',lightFill:'#F5EBD9'},
 commute:{dark:'#91CDD0',light:'#316F75',darkFill:'#263C3E',lightFill:'#E2F1F1'},
 quiz:{dark:'#B2BFF4',light:'#536AA5',darkFill:'#30374D',lightFill:'#E8ECFA'},
 morning:{dark:'#E9D395',light:'#806421',darkFill:'#3D3929',lightFill:'#F7F0D8'},
 evening:{dark:'#C6B9EE',light:'#6A5296',darkFill:'#353044',lightFill:'#EEE8F8'},
 workout:{dark:'#9DCDBA',light:'#376F5B',darkFill:'#293D36',lightFill:'#E1F0E9'},
 plan:{dark:'#AFBFEF',light:'#4B629B',darkFill:'#2E3546',lightFill:'#E6ECF9'},
};
const mix=(from:string,to:string,t:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(from.slice(i,i+2),16)*(1-t)+parseInt(to.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('').toUpperCase();
/** selected: plan B (lead 11/12) — the chosen tab keeps its own colour, stronger (fill mixed toward ink), and its ink is used for the card's top band. */
export function homeBookmarkTone(id:HomeBookmarkTab,isDark:boolean){const tone=tones[id],ink=isDark?tone.dark:tone.light,fill=isDark?tone.darkFill:tone.lightFill;return {ink,fill,selected:mix(fill,ink,isDark?.22:.18),selectedInk:isDark?mix(ink,'#FFFFFF',.45):mix(ink,'#000000',.25)};}

const luminance=(hex:string)=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b;};
/** WCAG contrast ratio of two #RRGGBB colours. */
export function contrastRatio(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
/**
 * Button fill for the chosen bookmark. Text on a filled button is the theme's onFill (white in light, the
 * background in dark — same rule as colorRoles); the fill is pushed away from that text until it reaches 4.5:1.
 */
export function homeBookmarkAccent(id:HomeBookmarkTab,theme:Theme){
 const tone=homeBookmarkTone(id,theme.isDark),on=theme.isDark?theme.colors.background:theme.colors.white,away=theme.isDark?'#FFFFFF':'#000000';
 let fill=tone.ink;for(let step=1;contrastRatio(fill,on)<4.5&&step<=10;step++)fill=mix(tone.ink,away,step*.08);
 return {fill,on,soft:tone.fill};
}
