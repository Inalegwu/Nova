import { Dialog } from '@base-ui/react/dialog';
import { Popover } from '@base-ui/react/popover';
import logoDark from '@/assets/images/win_dark.png';
import logo from '@/assets/images/win_light.png';
import t from '@/shared/config';
import { useGlobalState } from '@/web/state';
import { Icon, Switch } from '../atoms';

export default function AppSettings() {
  const colorMode = useGlobalState((s) => s.colorMode);
  const toggleColorMode = useGlobalState((s) => s.toggleColorMode);

  const isDark = colorMode === 'dark';

  const { data: version } = t.version.useQuery();
  t.library.createCollection.useMutation();

  return (
    <div className='flex text-[12.5px] flex-col w-full h-full py-1'>
      <div className='w-full px-2 py-1.25 hover:bg-dim/10 flex items-center cursor-pointer justify-between'>
        <span>Dark Mode</span>
        <Switch defaultChecked={!isDark} onCheckedChanged={toggleColorMode} />
      </div>
      {/* TODO: link to a documentation page */}
      <div className='w-full px-2 py-1.25 hover:bg-dim/10 flex items-center cursor-pointer justify-between'>
        <span>Help</span>
      </div>
      <Dialog.Root>
        <Dialog.Trigger className='menu-item'>
          <span>About Vanta</span>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop className='fixed inset-0 min-h-dvh bg-[#000000] opacity-20 transition-all duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 dark:opacity-70 supports-[-webkit-touch-callout:none]:absolute' />
          <Dialog.Popup className='fixed shadow top-1/2 left-1/2 -mt-8 w-xl max-w-3/6 h-5/6 overflow-hidden -translate-x-1/2 -translate-y-1/2 bg-ground rounded-xl border border-line transition-all duration-150 data-ending-style:scale-90 data-ending-style:opacity-0 data-starting-style:scale-90 data-starting-style:opacity-0'>
            <div className='w-full gap-3 h-full flex flex-col items-center justify-center'>
              <Dialog.Close className='absolute top-3 left-3'>
                <Icon name='X' size={16} />
              </Dialog.Close>
              {/* <div className='' /> */}
              <img
                src={isDark ? logoDark : logo}
                className='size-32 my-3 rounded-2xl'
                alt='logo'
              />
              <div className='flex flex-col mt-3 items-center justify-center'>
                <span className='text-xl font-bold'>Vanta</span>
                <span className='text-md text-muted'>By DisgruntledDevs</span>
              </div>
              <span className='text-xs bg-panel tracking-wide rounded-md px-2 py-1'>
                v{version}
              </span>
              <div className='rounded-lg bg-dim/8 text-sm border flex flex-col w-5/6 my-4'>
                <div className='w-full border-b p-2 flex items-center justify-between cursor-pointer'>
                  <span>Whats New</span>
                  <Icon name='ArrowRight' size={14} />
                </div>
                <div className='w-full p-2 flex items-center justify-between cursor-pointer'>
                  <span>Website</span>
                  <Icon name='ArrowUpRight' size={14} />
                </div>
              </div>
              {/* <div className='rounded-lg bg-dim/8 text-sm border flex flex-col w-5/6'>
                <div className='w-full border-b p-2 flex items-center justify-between cursor-pointer'>
                  <span>Credits</span>
                  <Icon name='ArrowRight' size={14} />
                </div>
                <div className='w-full p-2 flex items-center justify-between cursor-pointer'>
                  <span>Legal</span>
                  <Icon name='ArrowRight' size={14} />
                </div>
              </div> */}
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
