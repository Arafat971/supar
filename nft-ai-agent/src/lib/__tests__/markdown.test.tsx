import { render, screen } from '@testing-library/react';
import { Markdown } from '../markdown';

describe('markdown renderer', () => {
  it('renders bold text', () => {
    render(<Markdown text="Hello **world**" />);
    expect(screen.getByText('world')).toBeInTheDocument();
  });

  it('escapes HTML instead of executing it', () => {
    const { container } = render(<Markdown text={'<script>alert("xss")</script> safe **text**'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>');
    expect(screen.getByText('text')).toBeInTheDocument();
  });

  it('renders lists', () => {
    render(<Markdown text={'- one\n- two'} />);
    expect(screen.getByText('one')).toBeInTheDocument();
    expect(screen.getByText('two')).toBeInTheDocument();
  });

  it('renders fenced code blocks', () => {
    const { container } = render(<Markdown text={'```\nconst a = 1;\n```'} />);
    expect(container.textContent).toContain('const a = 1;');
  });

  it('drops unsafe links but keeps http links', () => {
    const { container } = render(<Markdown text={'[ok](https://example.com) [bad](javascript:alert(1))'} />);
    const anchors = container.querySelectorAll('a');
    expect(anchors).toHaveLength(1);
    expect(anchors[0].getAttribute('href')).toBe('https://example.com');
  });

  it('renders blockquotes', () => {
    render(<Markdown text={'> quoted note'} />);
    expect(screen.getByText('quoted note')).toBeInTheDocument();
  });
});
