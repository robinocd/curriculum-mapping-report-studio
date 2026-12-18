import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
}

interface CustomSelectProps<T extends string = string> {
  id?: string;
  value: T;
  options: CustomSelectOption<T>[];
  onChange: (value: T) => void;
  variant?: 'compact' | 'form';
  prefixLabel?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  minWidth?: number;
  align?: 'left' | 'right';
}

export function CustomSelect<T extends string = string>({
  id,
  value,
  options,
  onChange,
  variant = 'form',
  prefixLabel,
  ariaLabel,
  ariaLabelledBy,
  minWidth,
  align = 'left',
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value)
    )
  );
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});

  const generatedId = useId();
  const triggerId = id ?? `custom-select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLUListElement>(null);

  const selectedOption = options.find((o) => o.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const edgePad = 12;
    const gap = 6;

    const measuredH = popoverRef.current?.offsetHeight;
    const estimatedH = measuredH && measuredH > 0 ? measuredH : Math.min(300, options.length * 48 + 14);
    const spaceBelow = viewportH - rect.bottom - edgePad;
    const spaceAbove = rect.top - edgePad;
    const flipUp = spaceBelow < estimatedH && spaceAbove > spaceBelow;

    const menuMinWidth = Math.max(rect.width, 180);
    const maxW = Math.min(380, viewportW - edgePad * 2);
    const measuredW = popoverRef.current?.offsetWidth ?? menuMinWidth;
    const effectiveW = Math.min(Math.max(measuredW, menuMinWidth), maxW);

    let left = align === 'right' ? rect.right - effectiveW : rect.left;
    if (left + effectiveW > viewportW - edgePad) {
      left = Math.max(edgePad, viewportW - edgePad - effectiveW);
    }
    if (left < edgePad) {
      left = edgePad;
    }

    const maxHeight = Math.max(120, Math.min(320, (flipUp ? spaceAbove : spaceBelow) - gap));

    if (flipUp) {
      setPopoverStyle({
        position: 'fixed',
        left,
        bottom: viewportH - rect.top + gap,
        top: 'auto',
        right: 'auto',
        minWidth: menuMinWidth,
        maxWidth: maxW,
        maxHeight,
        overflowY: 'auto',
        zIndex: 1000,
      });
    } else {
      setPopoverStyle({
        position: 'fixed',
        left,
        top: rect.bottom + gap,
        bottom: 'auto',
        right: 'auto',
        minWidth: menuMinWidth,
        maxWidth: maxW,
        maxHeight,
        overflowY: 'auto',
        zIndex: 1000,
      });
    }
  }, [align, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = containerRef.current?.contains(target) ?? false;
      const inPopover = popoverRef.current?.contains(target) ?? false;
      if (!inTrigger && !inPopover) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, options, value, updatePosition]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setActiveIndex(options.length - 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = options[activeIndex];
      if (target) {
        onChange(target.value);
      }
      setOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`custom-select ${variant === 'compact' ? 'custom-select--compact' : 'custom-select--form'}`}
      style={minWidth ? { minWidth } : undefined}
    >
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={`custom-select-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="custom-select-value">
          {prefixLabel && <span className="custom-select-prefix">{prefixLabel}: </span>}
          <span className="custom-select-text">{selectedOption?.label}</span>
        </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`custom-select-chevron ${open ? 'is-rotated' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <ul
            ref={popoverRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={ariaLabelledBy ?? triggerId}
            className="custom-select-popover custom-select-popover--portal"
            style={popoverStyle}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  className={`custom-select-option ${isSelected ? 'is-selected' : ''} ${
                    isHighlighted ? 'is-highlighted' : ''
                  }`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  <div className="custom-select-option-body">
                    <span className="custom-select-option-label">{opt.label}</span>
                    {opt.description && (
                      <span className="custom-select-option-desc">{opt.description}</span>
                    )}
                  </div>
                  {isSelected && (
                    <Check size={14} aria-hidden="true" className="custom-select-check" />
                  )}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}
