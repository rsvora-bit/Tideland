import {describe,expect,it,vi} from 'vitest';
import {shouldIgnoreGameplayKey,shouldPreventBrowserCloseShortcut} from './Input';

describe('gameplay keyboard target filtering',()=>{
  it('lets native keyboard activation reach a nested button child',()=>{
    const closest=vi.fn((selector:string)=>selector.includes('button')?{}:null);
    expect(shouldIgnoreGameplayKey({closest} as unknown as EventTarget,'Space')).toBe(true);
    expect(closest).toHaveBeenCalledWith('input,select,textarea,button,a,[role="button"],[contenteditable]:not([contenteditable="false"])');
  });

  it('keeps developer shortcuts global while editing or focused on controls',()=>{
    const target={closest:vi.fn(()=>({}))} as unknown as EventTarget;
    for(const code of ['F1','F3','F4','F10'])expect(shouldIgnoreGameplayKey(target,code)).toBe(false);
  });

  it('keeps Escape as a global back key when a control has focus',()=>{
    const target={closest:vi.fn(()=>({}))} as unknown as EventTarget;
    expect(shouldIgnoreGameplayKey(target,'Escape')).toBe(false);
  });

  it('does not classify ordinary gameplay targets as interactive',()=>{
    expect(shouldIgnoreGameplayKey({closest:vi.fn(()=>null)} as unknown as EventTarget,'Space')).toBe(false);
    expect(shouldIgnoreGameplayKey(null,'Space')).toBe(false);
  });

  it('prevents Ctrl+W only while gameplay is active',()=>{
    expect(shouldPreventBrowserCloseShortcut(true,'KeyW',true)).toBe(true);
    expect(shouldPreventBrowserCloseShortcut(false,'KeyW',true)).toBe(false);
    expect(shouldPreventBrowserCloseShortcut(true,'KeyW',false)).toBe(false);
    expect(shouldPreventBrowserCloseShortcut(true,'KeyS',true)).toBe(false);
  });
});
