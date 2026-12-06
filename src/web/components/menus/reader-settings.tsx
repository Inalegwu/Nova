import { useGlobalState } from '@/web/state';
import { Icon, Switch } from '../atoms';

export default function ReaderSettings() {
  const colorMode = useGlobalState((s) => s.colorMode);
  const toggleColorMode = useGlobalState((s) => s.toggleColorMode);

  return (
    <div className='flex text-[12.5px] flex-col w-full h-full py-1'>
      <div className='w-full px-2 py-1.25 hover:bg-dim/10 flex items-center cursor-pointer justify-between'>
        <span>Dark Mode</span>
        <Switch
          defaultChecked={colorMode === 'dark'}
          onCheckedChanged={toggleColorMode}
        />
      </div>
      <div className='w-full px-2 py-1.25 hover:bg-dim/10 flex items-center cursor-pointer justify-between'>
        <span>Bookmark</span>
        <Icon name='BookmarksSimple' size={14} />
      </div>
    </div>
  );
}
