import { Switch as BaseSwitch } from '@base-ui/react/switch';

type Props = {
  defaultChecked?: boolean;
  onCheckedChanged?: () => void;
};

export default function Switch({ defaultChecked, onCheckedChanged }: Props) {
  return (
    <BaseSwitch.Root
      onCheckedChange={onCheckedChanged}
      defaultChecked={defaultChecked}
      className='flex rounded-full inset-10 cursor-pointer h-5 w-9 shrink-0 border border-line bg-panel p-0.5 transition-colors duration-150 ease-[ease] data-checked:bg-panel'
    >
      <BaseSwitch.Thumb className='size-3.5 rounded-full shadow bg-ink transition-[translate,background-color] duration-150 ease-[ease] data-checked:translate-x-4 data-checked:bg-thumb' />
    </BaseSwitch.Root>
  );
}
