<?php
// Source - https://stackoverflow.com/a
// Posted by Anatoliy, modified by community. See post 'Timeline' for change history
// Retrieved 2025-11-22, License - CC BY-SA 3.0

function getRandomColor() {
  var letters = '0123456789ABCDEF';
  var color = '#';
  for (var i = 0; i < 6; i++) {
    color += letters[Math.floor(Math.random() * 16)];
  }
  return color;
}



function setRandomColor() {
  $("#colorpad").css("background-color", getRandomColor());
}
declare(strict_types=1);

/**
 * Model for SVG outputs
 */
class RendererModel
{
    /** @var array<string> $lines text to display */
    public $lines;

    /** @var string $font Font family */
    public $font;

    /** @var string $font Font weight */
    public $weight;

    /** @var string $color Font color */
    public $color;

    /** @var string $background Background color */
    public $background;

    /** @var int $size Font size */
    public $size;

    /** @var bool $center Whether or not to center text horizontally */
    public $center;

    /** @var bool $vCenter Whether or not to center text vertically */
    public $vCenter;

    /** @var int $width SVG width (px), the widest line width */
    public $width;

    /** @var array<int> $lineWidths width each line is typed across (px) */
    public $lineWidths;

    /** @var bool $widthSpeed True = scale each line's typing time with its width */
    public $widthSpeed;

    /** @var array<int> $typeDurations typing duration of each line (ms) */
    public $typeDurations;

    /** @var int $height SVG height (px) */
    public $height;

    /** @var bool $multiline True = wrap to new lines, False = retype on same line */
    public $multiline;

    /** @var int $duration print duration in milliseconds */
    public $duration;

    /** @var int $pause pause duration between lines in milliseconds */
    public $pause;

    /** @var array<int> $delay delay before each line starts in milliseconds */
    public $delay;

    /** @var bool $repeat Whether to loop around to the first line after the last */
    public $repeat;

    /** @var string $separator Line separator */
    public $separator;

    /** @var bool $random True = Sort lines in random order */
    public $random;

    /** @var array<int>|null $groups Group sizes for grouped animation mode, null if disabled */
    public $groups;

    /** @var string $fontCSS CSS required for displaying the selected font */
    public $fontCSS;

    /** @var string $letterSpacing Letter spacing */
    public $letterSpacing;

    /** @var string $template Path to template file */
    public $template;

    /** @var array<string, string> $DEFAULTS */
    private $DEFAULTS = [
        "font" => "monospace",
        "weight" => "400",
        "color" => "getRandomColor()",
        "background" => "#00000000",
        "size" => "20",
        "center" => "false",
        "vCenter" => "false",
        "width" => "400",
        "widthSpeed" => "false",
        "height" => "50",
        "multiline" => "false",
        "duration" => "5000",
        "pause" => "0",
        "delay" => "0",
        "repeat" => "true",
        "separator" => ";",
        "random" => "false",
        "letterSpacing" => "normal",
    ];

    /**
     * Construct RendererModel
     *
     * @param string $template Path to the template file
     * @param array<string, string> $params request parameters
     */
    public function __construct($template, $params)
    {
        $this->template = $template;
        $this->separator = $params["separator"] ?? $this->DEFAULTS["separator"];
        $this->random = $this->checkBoolean($params["random"] ?? $this->DEFAULTS["random"]);
        $this->lines = $this->checkLines($params["lines"] ?? "");
        $this->font = $this->checkFont($params["font"] ?? $this->DEFAULTS["font"]);
        $this->weight = $this->checkNumberPositive($params["weight"] ?? $this->DEFAULTS["weight"], "Font weight");
        $this->color = $this->checkColor($params["color"] ?? $this->DEFAULTS["color"], "color");
        $this->background = $this->checkColor($params["background"] ?? $this->DEFAULTS["background"], "background");
        $this->size = $this->checkNumberPositive($params["size"] ?? $this->DEFAULTS["size"], "Font size");
        $this->center = $this->checkBoolean($params["center"] ?? $this->DEFAULTS["center"]);
        $this->vCenter = $this->checkBoolean($params["vCenter"] ?? $this->DEFAULTS["vCenter"]);
        $this->lineWidths = $this->checkWidths($params["width"] ?? $this->DEFAULTS["width"], count($this->lines));
        $this->width = max($this->lineWidths);
        $this->widthSpeed = $this->checkBoolean($params["widthSpeed"] ?? $this->DEFAULTS["widthSpeed"]);
        $this->height = $this->checkNumberPositive($params["height"] ?? $this->DEFAULTS["height"], "Height");
        $this->multiline = $this->checkBoolean($params["multiline"] ?? $this->DEFAULTS["multiline"]);
        $this->duration = $this->checkNumberPositive($params["duration"] ?? $this->DEFAULTS["duration"], "duration");
        $this->pause = $this->checkNumberNonNegative($params["pause"] ?? $this->DEFAULTS["pause"], "pause");
        $this->delay = $this->checkDelays($params["delay"] ?? $this->DEFAULTS["delay"], count($this->lines));
        $this->repeat = $this->checkBoolean($params["repeat"] ?? $this->DEFAULTS["repeat"]);
        $this->groups = $this->checkGroups($params["groups"] ?? null, count($this->lines));
        if ($this->random) {
            $this->shuffleLines();
        }
        $this->typeDurations = $this->computeTypeDurations();
        $this->fontCSS = $this->fetchFontCSS($this->font, $this->weight, $params["lines"]);
        $this->letterSpacing = $this->checkLetterSpacing($params["letterSpacing"] ?? $this->DEFAULTS["letterSpacing"]);
    }

    /**
     * Typing duration for each line in milliseconds.
     *
     * With widthSpeed disabled every line types for the full duration. With it
     * enabled each line types in proportion to its width, so all lines move at
     * the same pixels per second. Pauses and delays are unaffected.
     *
     * @return array<int>
     */
    private function computeTypeDurations()
    {
        if (!$this->widthSpeed || $this->width === 0) {
            return array_fill(0, count($this->lines), $this->duration);
        }
        return array_map(
            fn(int $lineWidth): int => max(1, (int) round(($this->duration * $lineWidth) / $this->width)),
            $this->lineWidths
        );
    }

    /**
     * Shuffle lines and their delays, keeping groups together as units when groups are set
     */
    private function shuffleLines()
    {
        if ($this->groups !== null) {
            // Shuffle whole groups so lines and their delays stay together
            $chunks = [];
            $offset = 0;
            foreach ($this->groups as $size) {
                $chunks[] = [
                    "lines" => array_slice($this->lines, $offset, $size),
                    "delay" => array_slice($this->delay, $offset, $size),
                    "width" => array_slice($this->lineWidths, $offset, $size),
                ];
                $offset += $size;
            }
            shuffle($chunks);
            $this->lines = [];
            $this->delay = [];
            $this->lineWidths = [];
            foreach ($chunks as $chunk) {
                array_push($this->lines, ...$chunk["lines"]);
                array_push($this->delay, ...$chunk["delay"]);
                array_push($this->lineWidths, ...$chunk["width"]);
            }
            $this->groups = array_map(function ($chunk) {
                return count($chunk["lines"]);
            }, $chunks);
        } else {
            $items = [];
            foreach ($this->lines as $index => $line) {
                $items[] = [
                    "line" => $line,
                    "delay" => $this->delay[$index],
                    "width" => $this->lineWidths[$index],
                ];
            }
            shuffle($items);
            $this->lines = [];
            $this->delay = [];
            $this->lineWidths = [];
            foreach ($items as $item) {
                $this->lines[] = $item["line"];
                $this->delay[] = $item["delay"];
                $this->lineWidths[] = $item["width"];
            }
        }
    }

    /**
     * Validate lines and return array of string
     *
     * @param string $lines Semicolon-separated lines parameter
     * @return array<string> escaped array of lines
     */
    private function checkLines($lines)
    {
        if (!$lines) {
            throw new UnprocessableEntityException("Lines parameter must be set.");
        }
        if (strlen($this->separator) === 1) {
            $lines = rtrim($lines, $this->separator);
        }
        $exploded = explode($this->separator, $lines);
        // escape special characters to prevent code injection
        return array_map("htmlspecialchars", $exploded);
    }

    /**
     * Validate font family and return valid string
     *
     * @param string $font Font name parameter
     * @return string Sanitized font name
     */
    private function checkFont($font)
    {
        // return sanitized font name
        return preg_replace("/[^0-9A-Za-z\- ]/", "", $font);
    }

    /**
     * Validate font color and return valid string
     *
     * @param string $color Color parameter
     * @param string $field Field name for displaying in case of error
     * @return string Sanitized color with preceding hash symbol
     */
    private function checkColor($color, $field)
    {
        $sanitized = (string) preg_replace("/[^0-9A-Fa-f]/", "", $color);
        // if color is not a valid length, use the default
        if (!in_array(strlen($sanitized), [3, 4, 6, 8])) {
            return $this->DEFAULTS[$field];
        }
        // return sanitized color
        return "#" . $sanitized;
    }

    /**
     * Validate positive numeric parameter and return valid integer
     *
     * @param string $num Parameter to validate
     * @param string $field Field name for displaying in case of error
     * @return int Sanitized digits and int
     */
    private function checkNumberPositive($num, $field)
    {
        $digits = intval(preg_replace("/[^0-9\-]/", "", $num));
        if ($digits <= 0) {
            throw new UnprocessableEntityException("$field must be a positive number.");
        }
        return $digits;
    }

    /**
     * Validate non-negative numeric parameter and return valid integer
     *
     * @param string $num Parameter to validate
     * @param string $field Field name for displaying in case of error
     * @return int Sanitized digits and int
     */
    private function checkNumberNonNegative($num, $field)
    {
        $digits = intval(preg_replace("/[^0-9\-]/", "", $num));
        if ($digits < 0) {
            throw new UnprocessableEntityException("$field must be a non-negative number.");
        }
        return $digits;
    }

    /**
     * Validate and expand width values.
     *
     * A single value applies to every line. Multiple values must contain
     * exactly one positive integer for each line.
     *
     * @param string $width Width value or semicolon-separated width values
     * @param int $lineCount Number of rendered lines
     * @return array<int> Validated width values
     */
    private function checkWidths($width, $lineCount)
    {
        $values = explode(";", (string) $width);
        if (count($values) === 1) {
            $values = array_fill(0, $lineCount, $values[0]);
        }
        if (count($values) !== $lineCount) {
            throw new UnprocessableEntityException("width must contain either one value or one value per line.");
        }
        return array_map(function ($value) {
            return $this->checkNumberPositive($value, "Width");
        }, $values);
    }

    /**
     * Validate and expand delay values.
     *
     * A single value applies to every line. Multiple values must contain
     * exactly one non-negative integer for each line.
     *
     * @param string $delay Delay value or semicolon-separated delay values
     * @param int $lineCount Number of rendered lines
     * @return array<int> Validated delay values
     */
    private function checkDelays($delay, $lineCount)
    {
        $values = explode(";", (string) $delay);
        if (count($values) === 1) {
            $values = array_fill(0, $lineCount, $values[0]);
        }
        if (count($values) !== $lineCount) {
            throw new UnprocessableEntityException("delay must contain either one value or one value per line.");
        }
        return array_map(function ($value) {
            return $this->checkDelayValue($value);
        }, $values);
    }

    /**
     * Validate one delay value without silently accepting malformed input.
     *
     * @param string $value Delay in milliseconds
     * @return int Validated delay
     */
    private function checkDelayValue($value)
    {
        $value = trim((string) $value);
        if ($value === "" || !preg_match("/^\d+$/", $value)) {
            throw new UnprocessableEntityException("delay must be a non-negative integer.");
        }
        return intval($value);
    }

    /**
     * Validate "true" or "false" value as string and return boolean
     *
     * @param string $bool Boolean parameter as string
     * @return boolean Whether or not $bool is set to "true"
     */
    private function checkBoolean($bool)
    {
        return strtolower($bool) == "true";
    }

    /**
     * Fetch CSS with Base-64 encoding from Google Fonts
     *
     * @param string $font Google Font to fetch
     * @param string $text Text to display in font
     * @return string The CSS for displaying the font
     */
    private function fetchFontCSS($font, $weight, $text)
    {
        // skip checking if left as default
        if ($font != $this->DEFAULTS["font"]) {
            // fetch and convert from Google Fonts
            $from_google_fonts = GoogleFontConverter::fetchFontCSS($font, $weight, $text);
            if ($from_google_fonts) {
                // return the CSS for displaying the font
                return "<style>\n{$from_google_fonts}</style>\n";
            }
        }
        // font is not found
        return "";
    }

    /**
     * Validate unit for size properties
     *
     * This method validates if the given unit is a valid CSS size unit.
     * It supports various units such as px, em, rem, pt, pc, in, cm, mm,
     * ex, ch, vh, vw, vmin, vmax, and percentages.
     *
     * @param string $unit Unit for validation
     * @return bool True if valid, false otherwise
     */
    private function isValidUnit($unit)
    {
        return (bool) preg_match("/^(-?\\d+(\\.\\d+)?(px|em|rem|pt|pc|in|cm|mm|ex|ch|vh|vw|vmin|vmax|%))$/", $unit);
    }

    /**
     * Validate letter spacing
     *
     * This method validates the letter spacing property for fonts.
     * It allows specific keywords (normal, inherit, initial, revert, revert-layer, unset)
     * and valid CSS size units.
     *
     * @param string $letterSpacing Letter spacing for validation
     * @return string Validated letter spacing
     */
    private function checkLetterSpacing($letterSpacing)
    {
        // List of valid keywords for letter-spacing
        $keywords = "normal|inherit|initial|revert|revert-layer|unset";

        // Check if the input matches one of the keywords or a valid unit
        if (preg_match("/^($keywords)$/", $letterSpacing) || $this->isValidUnit($letterSpacing)) {
            return $letterSpacing;
        }

        // Return the default letter spacing value if the input is invalid
        return $this->DEFAULTS["letterSpacing"];
    }

    /**
     * Validate and parse the groups parameter
     *
     * @param string|null $groups Comma-separated group sizes, e.g. "2,1"
     * @param int $lineCount Total number of lines
     * @return array<int>|null Parsed group sizes, or null if parameter not provided
     */
    private function checkGroups($groups, $lineCount)
    {
        if ($groups === null || $groups === "") {
            return null;
        }
        $sizes = [];
        foreach (explode(",", $groups) as $part) {
            $n = intval(trim($part));
            if ($n <= 0) {
                throw new UnprocessableEntityException("Each group size must be a positive number.");
            }
            $sizes[] = $n;
        }
        $total = array_sum($sizes);
        if ($total !== $lineCount) {
            throw new UnprocessableEntityException(
                "Sum of group sizes ($total) must equal number of lines ($lineCount)."
            );
        }
        return $sizes;
    }
}
