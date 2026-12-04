# Worked example: test design from a spec

Spec: *"`shipping_cost(weight_kg)` is $5 up to 1 kg, $5 + $2 per extra started kg up to 20 kg. Over 20 kg raises ValueError. Weight must be positive."*

| Technique | Case | Expected | Why |
|---|---|---|---|
| Partition | 0.5 | 5 | light parcel |
| Boundary | 1.0 | 5 | top of first band |
| Boundary | 1.01 | 7 | "started kg" rounds up |
| Partition | 3.5 | 11 | middle band: 5 + 2×3 |
| Boundary | 20 | 43 | max allowed |
| Boundary | 20.01 | ValueError | just over |
| Invalid | 0 | ValueError | not positive |
| Invalid | -1 | ValueError | negative |
| Invalid | "2" | TypeError? | **spec question:** should strings be rejected or converted? |

Spec questions to ask: currency rounding? is exactly 0 allowed? what about `None`?
