import { Menu } from '@base-ui/react/menu';
import { Settings } from '@solar-icons/react';
import { useRouter } from '@tanstack/react-router';
import { motion } from 'motion/react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import t from '@/shared/config';
import { useGlobalState, useLibraryState } from '../state/global';
import { Icon } from './atoms';
import AppSettings from './menus/app-settings';

type LayoutProps = {
  children?: React.ReactNode;
};

function ScanObserver() {
  const utils = t.useUtils();
  const lastVersionRef = useRef<number | undefined>(undefined);

  t.library.state.useSubscription(undefined, {
    onData: (next) => {
      if (
        next?.version !== undefined &&
        next.version !== lastVersionRef.current
      ) {
        lastVersionRef.current = next.version;
        utils.library.contents.invalidate();
      }
    },
  });

  return null;
}

export default function Layout({ children }: LayoutProps) {
  const router = useRouter();

  const { mutate: maximize } = t.window.maximize.useMutation();
  const { mutate: close } = t.window.closeWindow.useMutation();

  const colorMode = useGlobalState((s) => s.colorMode);
  const isFirstLaunch = useGlobalState((s) => s.firstLaunch);
  const libraries = useLibraryState((s) => s.roots);

  const [sidebar, setSidebar] = useState(true);

  useEffect(() => {
    if (colorMode === 'light') {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
  }, [colorMode]);

  useEffect(() => {
    toast.dismiss();
  }, []);

  useEffect(() => {
    if (isFirstLaunch) {
      router.navigate({
        to: '/first-launch',
      });
    }
  }, []);

  return (
    <div className='w-full h-screen flex overflow-hidden transition'>
      <ScanObserver />
      <motion.aside
        animate={{
          width: sidebar ? '19%' : 0,
          opacity: sidebar ? 1 : 0,
        }}
        transition={{
          type: 'spring',
          stiffness: 300,
          damping: 30,
          restDelta: 0.5,
          restSpeed: 2,
        }}
        className='h-full border-r shrink-0 overflow-hidden bg-panel'
      >
        <div className='w-full flex items-center justify-start px-2 py-1'>
          <button className='p-1.25' onClick={() => close()}>
            <Icon name='X' size={14} weight='bold' />
          </button>
        </div>
        <div className='w-full h-[92%] flex-1'>
          <div className='flex flex-col py-2 items-start'>
            <span className='w-full px-2 mb-2 text-start font-medium'>
              Libraries
            </span>
            {libraries.map((library) => (
              <span
                key={library.root}
                className='w-full px-4 text-ui py-1.25 hover:bg-dim/10 flex items-center cursor-pointer justify-between outline-none'
              >
                {library.name}
              </span>
            ))}
          </div>
          <div className='flex flex-col py-2 items-start'>
            <span className='w-full px-2 mb-2 text-start font-medium'>
              Favourites
            </span>
          </div>
        </div>
        <div className='w-full flex items-center justify-start px-2 py-1'>
          <SettingsMenu />
        </div>
      </motion.aside>
      <motion.div
        transition={{
          type: 'spring',
          stiffness: 300,
          damping: 30,
          restDelta: 0.5,
          restSpeed: 2,
        }}
        animate={{ width: sidebar ? '81%' : '100%' }}
        className='h-full min-w-0 flex-1'
      >
        <div className='px-2 py-0.5 w-full flex items-center justify-between'>
          <div className='flex items-center justify-start gap-3'>
            {!sidebar && (
              <button className='p-1.25' onClick={() => close()}>
                <Icon name='X' size={14} weight='bold' />
              </button>
            )}
            <button className='p-1.25' onClick={() => setSidebar((v) => !v)}>
              <Icon name='Sidebar' size={16} weight='fill' />
            </button>
            {/* TODO: breadcrumbs */}
          </div>
          <div id='drag-region' className='p-3 w-[85%]' />
          <div className='flex items-center justify-end gap-3'>
            <button className='p-1' onClick={() => maximize()}>
              <Icon name='ArrowsOutSimple' weight='bold' size={16} />
            </button>
          </div>
        </div>
        <div className='w-full h-full'>{children}</div>
      </motion.div>
    </div>
  );
}

function SettingsMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger>
        <Settings weight='Bold' size={16} />
      </Menu.Trigger>
      <Menu.Portal className='z-30'>
        <Menu.Positioner sideOffset={10} side='bottom' className='outline-none'>
          {/* <Menu.Arrow className="relative block w-3 h-1.5 overflow-clip data-[side=bottom]:-top-1.5 data-[side=left]:-right-2.25 data-[side=left]:rotate-90 data-[side=right]:-left-2.25 data-[side=right]:-rotate-90 data-[side=top]:-bottom-1.5 data-[side=top]:rotate-180 before:content-[''] before:absolute before:bottom-0 before:left-1/2 before:w-[calc(6px*sqrt(2))] before:h-[calc(6px*sqrt(2))] before:bg-background before:border before:border-border before:transform-[translate(-50%,50%)_rotate(45deg)]" /> */}
          <Menu.Popup className='popup w-50 overflow-hidden flex'>
            <AppSettings />
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
